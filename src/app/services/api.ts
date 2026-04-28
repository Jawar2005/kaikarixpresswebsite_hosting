import type { Address, CartItem, PriceRequest, Product, UserProfile } from '../store';
import { PRODUCTS } from '../data';

const API_BASE_URL = 'http://10.238.113.158:8000';
const REQUEST_TIMEOUT_MS = 8000;

export interface LocationSyncPayload {
  label: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  capturedAt: string;
  userId?: string | null;
}

export interface AccountSyncPayload {
  id: string;
  name: string;
  email: string;
  phone: string;
  joinedAt?: string;
  location?: LocationSyncPayload | null;
  addresses?: Address[];
  updatedAt: string;
}

export interface OrderSyncPayload {
  id: string;
  orderNumber: string;
  totalPrice: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
  estimatedDelivery: string;
  account: Pick<UserProfile, 'id' | 'name' | 'email' | 'phone'> | null;
  deliveryAddress: Address;
  deliveryLocation?: LocationSyncPayload | null;
  items: Array<{
    productId: string;
    name: string;
    unit: string;
    quantity: number;
    price: number;
    originalPrice?: number;
    category: string;
  }>;
}

export interface PriceRequestSyncPayload {
  requestId: string;
  account: Pick<UserProfile, 'id' | 'name' | 'email' | 'phone'> | null;
  location?: LocationSyncPayload | null;
  item: {
    productId: string;
    productName: string;
    quantity: number;
    currentPrice: number;
    originalPrice: number;
    requestedPrice: number;
  };
  requestedAt: string;
}

interface ApiResponse<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

const normalizeProduct = (product: Partial<Product>, index: number): Product => ({
  id: String(product.id ?? index + 1),
  name: product.name?.trim() || `Fresh Pick ${index + 1}`,
  price: Number(product.price ?? 0) || 0,
  originalPrice: product.originalPrice ? Number(product.originalPrice) : undefined,
  image: product.image || PRODUCTS[index % PRODUCTS.length].image,
  category: product.category || PRODUCTS[index % PRODUCTS.length].category,
  isOrganic: Boolean(product.isOrganic),
  unit: product.unit || '1 pack',
  rating: product.rating ? Number(product.rating) : PRODUCTS[index % PRODUCTS.length].rating,
  reviewCount: product.reviewCount ? Number(product.reviewCount) : PRODUCTS[index % PRODUCTS.length].reviewCount,
  isBestseller: Boolean(product.isBestseller),
});

const withTimeout = async <T>(promise: Promise<T>, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Request timed out')), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
};

const getErrorMessage = (error: unknown) => (error instanceof Error ? error.message : 'Unknown error');

const postJson = async <T>(path: string, payload: unknown): Promise<ApiResponse<T>> => {
  try {
    const response = await withTimeout(
      fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }),
    );

    let data: T | undefined;
    try {
      data = (await response.json()) as T;
    } catch {
      data = undefined;
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data,
        error: `Request failed with status ${response.status}`,
      };
    }

    return {
      ok: true,
      status: response.status,
      data,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      error: getErrorMessage(error),
    };
  }
};

export const buildLocationPayload = (
  label: string,
  latitude: number,
  longitude: number,
  accuracy?: number,
  userId?: string | null,
): LocationSyncPayload => ({
  label,
  latitude,
  longitude,
  accuracy,
  capturedAt: new Date().toISOString(),
  userId: userId ?? null,
});

export const buildOrderPayload = (
  order: {
    id: string;
    orderNumber: string;
    totalPrice: number;
    paymentMethod: string;
    status: string;
    createdAt: Date | string;
    estimatedDelivery: Date | string;
    deliveryAddress: Address;
  },
  items: CartItem[],
  account: UserProfile | null,
  deliveryLocation?: LocationSyncPayload | null,
): OrderSyncPayload => ({
  id: order.id,
  orderNumber: order.orderNumber,
  totalPrice: order.totalPrice,
  paymentMethod: order.paymentMethod,
  status: order.status,
  createdAt: new Date(order.createdAt).toISOString(),
  estimatedDelivery: new Date(order.estimatedDelivery).toISOString(),
  account: account
    ? {
        id: account.id,
        name: account.name,
        email: account.email,
        phone: account.phone,
      }
    : null,
  deliveryAddress: order.deliveryAddress,
  deliveryLocation: deliveryLocation ?? null,
  items: items.map((item) => ({
    productId: item.id,
    name: item.name,
    unit: item.unit,
    quantity: item.quantity,
    price: item.price,
    originalPrice: item.originalPrice,
    category: item.category,
  })),
});

export const buildPriceRequestPayload = (
  request: PriceRequest,
  item: CartItem,
  account: UserProfile | null,
  location?: LocationSyncPayload | null,
): PriceRequestSyncPayload => ({
  requestId: request.id,
  account: account
    ? {
        id: account.id,
        name: account.name,
        email: account.email,
        phone: account.phone,
      }
    : null,
  location: location ?? null,
  item: {
    productId: item.id,
    productName: item.name,
    quantity: item.quantity,
    currentPrice: item.price,
    originalPrice: item.originalPrice ?? item.price,
    requestedPrice: request.requestedPrice,
  },
  requestedAt: new Date(request.requestedAt).toISOString(),
});

export const apiService = {
  async fetchProducts(): Promise<Product[]> {
    try {
      const response = await withTimeout(
        fetch(`${API_BASE_URL}/products`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }),
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch products: ${response.statusText}`);
      }

      const data = await response.json();

      let products: unknown = data;

      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const payload = data as Record<string, unknown>;
        products = payload.products || payload.data || payload.items || [];
      }

      if (!Array.isArray(products)) {
        return PRODUCTS;
      }

      const normalizedProducts = products.map((product, index) =>
        normalizeProduct(product as Partial<Product>, index),
      );

      return normalizedProducts.length > 0 ? normalizedProducts : PRODUCTS;
    } catch (error) {
      console.error('Error fetching products:', error);
      return PRODUCTS;
    }
  },

  syncAccount(payload: AccountSyncPayload) {
    return postJson('/accounts', payload);
  },

  syncLocation(payload: LocationSyncPayload) {
    return postJson('/locations', payload);
  },

  submitOrder(payload: OrderSyncPayload) {
    return postJson('/orders', payload);
  },

  submitPriceRequest(payload: PriceRequestSyncPayload) {
    return postJson('/price-requests', payload);
  },
};
