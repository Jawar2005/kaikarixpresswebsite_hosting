/**
 * PaymentService.ts
 * ─────────────────────────────────────────────────────────────
 * Cashfree Payment Gateway – API service layer.
 *
 * Responsibilities:
 *  • Create payment orders via backend (never exposes Cashfree keys)
 *  • Verify payment status via backend
 *  • Open Cashfree checkout using official JS SDK (no manual URLs)
 *  • Guard against duplicate order creation (idempotency via localStorage)
 *  • Handle timeouts and network errors gracefully
 * ─────────────────────────────────────────────────────────────
 */

import { load } from '@cashfreepayments/cashfree-js';

// ── Backend base URL ─────────────────────────────────────────
// Points to your FastAPI backend running locally.
// When deploying, replace with your production backend URL.
// If using ngrok, paste the current ngrok URL here (they expire on restart).
const PAYMENT_API_BASE = 'https://13.235.13.144.nip.io';

// ── Cashfree SDK mode ────────────────────────────────────────
// Must match backend's CASHFREE_BASE_URL:
//   • Backend uses https://sandbox.cashfree.com/pg  → set 'sandbox'
//   • Backend uses https://api.cashfree.com/pg      → set 'production'
// Your .env has production keys (cfsk_ma_prod_*) so this MUST be 'production'
const CASHFREE_MODE: 'sandbox' | 'production' = 'production';

// ── Constants ────────────────────────────────────────────────
const REQUEST_TIMEOUT_MS = 15_000;
const PENDING_ORDER_KEY = 'kxp_pending_order';

// ── Types ────────────────────────────────────────────────────

/** Payload sent to backend. Must match CreateOrderRequest Pydantic schema. */
export interface CreateOrderPayload {
  customer_id: string;
  customer_phone: string;
  order_amount: number;
}

/** Response from POST /api/payment/create-order */
export interface CreateOrderResponse {
  success: boolean;
  message: string;
  order_id: string;
  payment_session_id?: string;
  order_amount?: number;
}

/** Response from GET /api/payment/verify/:order_id */
export interface VerifyPaymentResponse {
  success: boolean;
  message: string;
  order_id: string;
  order_status: 'SUCCESS' | 'FAILED' | 'PENDING' | 'NOT_FOUND' | string;
  payment_details?: {
    payment_id?: string;
    payment_amount?: number;
    payment_method?: string;
  };
}

/** Standardized result wrapper */
export interface PaymentResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  status?: number;
}

/** Result from SDK checkout */
export interface CheckoutResult {
  success: boolean;
  orderId: string;
  error?: string;
}

// ── Helpers ──────────────────────────────────────────────────

/** Race a promise against a timeout */
const withTimeout = <T>(promise: Promise<T>, ms = REQUEST_TIMEOUT_MS): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Request timed out. Please try again.')), ms);
  });

  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
};

/** Normalize any thrown value into a readable string */
const toErrorMessage = (err: unknown): string => {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return 'Something went wrong. Please try again.';
};

// ── Pending-order idempotency helpers ────────────────────────

/** Store a pending order_id so we can resume verification after redirect */
export const setPendingOrder = (orderId: string, meta?: Record<string, unknown>): void => {
  try {
    localStorage.setItem(
      PENDING_ORDER_KEY,
      JSON.stringify({ orderId, createdAt: Date.now(), ...meta }),
    );
  } catch {
    // localStorage may be unavailable — fail silently
  }
};

/** Retrieve the pending order (if any) */
export const getPendingOrder = (): { orderId: string; createdAt: number } | null => {
  try {
    const raw = localStorage.getItem(PENDING_ORDER_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

/** Clear the pending order after successful verification */
export const clearPendingOrder = (): void => {
  try {
    localStorage.removeItem(PENDING_ORDER_KEY);
  } catch {
    // noop
  }
};

/** Check if an order is already being processed (prevents duplicates) */
export const hasActiveOrder = (): boolean => {
  const pending = getPendingOrder();
  if (!pending) return false;
  const STALE_THRESHOLD_MS = 30 * 60 * 1000;
  return Date.now() - pending.createdAt < STALE_THRESHOLD_MS;
};

// ── Core API methods ─────────────────────────────────────────

/**
 * Create a payment order via the backend.
 * The backend calls Cashfree's Create Order API and returns session details.
 */
export const createPaymentOrder = async (
  payload: CreateOrderPayload,
): Promise<PaymentResult<CreateOrderResponse>> => {
  try {
    console.log('[Payment] Creating order:', payload);

    const response = await withTimeout(
      fetch(`${PAYMENT_API_BASE}/api/payment/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
        body: JSON.stringify(payload),
      }),
    );

    let data: CreateOrderResponse;
    try {
      data = (await response.json()) as CreateOrderResponse;
    } catch {
      return {
        ok: false,
        status: response.status,
        error: `Server returned invalid JSON (HTTP ${response.status}). Is the backend running?`,
      };
    }

    console.log('[Payment] Create order response:', response.status, data);

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data,
        error: data.message ?? `Order creation failed (HTTP ${response.status})`,
      };
    }

    return { ok: true, status: response.status, data };
  } catch (err) {
    console.error('[Payment] Create order error:', err);
    return { ok: false, error: toErrorMessage(err) };
  }
};

/**
 * Verify payment status via the backend.
 * The backend calls Cashfree's order status API and returns the result.
 */
export const verifyPayment = async (
  orderId: string,
): Promise<PaymentResult<VerifyPaymentResponse>> => {
  try {
    console.log('[Payment] Verifying order:', orderId);

    const response = await withTimeout(
      fetch(`${PAYMENT_API_BASE}/api/payment/verify/${encodeURIComponent(orderId)}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
      }),
    );

    let data: VerifyPaymentResponse;
    try {
      data = (await response.json()) as VerifyPaymentResponse;
    } catch {
      return {
        ok: false,
        status: response.status,
        error: `Server returned invalid JSON (HTTP ${response.status}). Is the backend running?`,
      };
    }

    console.log('[Payment] Verify response:', response.status, data);

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data,
        error: data.message ?? `Verification failed (HTTP ${response.status})`,
      };
    }

    return { ok: true, status: response.status, data };
  } catch (err) {
    console.error('[Payment] Verify error:', err);
    return { ok: false, error: toErrorMessage(err) };
  }
};

// ── Cashfree JS SDK Checkout ─────────────────────────────────

// Cache the SDK instance so we only load once
let cashfreeInstance: Awaited<ReturnType<typeof load>> | null = null;

/**
 * Initialize the Cashfree JS SDK (lazy singleton).
 * Mode MUST match backend's Cashfree environment.
 */
const getCashfreeSDK = async () => {
  if (!cashfreeInstance) {
    console.log(`[Cashfree] Loading SDK in ${CASHFREE_MODE} mode...`);
    cashfreeInstance = await load({ mode: CASHFREE_MODE });
    console.log('[Cashfree] SDK loaded successfully');
  }
  return cashfreeInstance;
};

/**
 * Open Cashfree's checkout using the official JS SDK.
 *
 * This replaces manual URL construction (which caused 404 errors).
 * The SDK handles the entire payment UI flow.
 *
 * @param paymentSessionId - Fresh session ID from backend
 * @param orderId - The order ID to track after payment
 */
export const openCashfreeCheckout = async (
  paymentSessionId: string,
  orderId: string,
): Promise<CheckoutResult> => {
  if (!paymentSessionId) {
    return {
      success: false,
      orderId,
      error: 'No payment session ID received from server.',
    };
  }

  try {
    const cashfree = await getCashfreeSDK();

    console.log('[Cashfree] Opening checkout for order:', orderId);

    const result = await cashfree.checkout({
      paymentSessionId,
      redirectTarget: '_self',
    });

    // The SDK returns { error, redirect, paymentDetails }
    if (result.error) {
      console.error('[Cashfree] Checkout error:', result.error);
      return {
        success: false,
        orderId,
        error: result.error.message ?? 'Payment was cancelled or failed.',
      };
    }

    if (result.redirect) {
      // User is being redirected to return_url — verification happens on PaymentStatus page
      return { success: true, orderId };
    }

    // Payment completed without redirect
    return { success: true, orderId };
  } catch (err) {
    console.error('[Cashfree] SDK error:', err);
    return {
      success: false,
      orderId,
      error: err instanceof Error ? err.message : 'Cashfree checkout failed to load.',
    };
  }
};
