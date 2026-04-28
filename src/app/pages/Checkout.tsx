import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, ChevronRight, CreditCard, Lock, Loader2, MapPin, Tag, Truck, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { apiService, buildLocationPayload, buildOrderPayload } from '../services/api';
import {
  createPaymentOrder,
  hasActiveOrder,
  openCashfreeCheckout,
  setPendingOrder,
  type CreateOrderPayload,
} from '../services/PaymentService';
import { Address, Order, useStore } from '../store';
import { COUPON_CODES } from '../data';
import {
  calculateCartSubtotal,
  formatAddressSummary,
  formatCurrency,
  getCartItemCount,
  getPaymentLabel,
} from '../utils/commerce';

const PAYMENT_OPTIONS = [
  { id: 'upi', label: 'UPI', description: 'GPay, PhonePe, Paytm' },
  { id: 'card', label: 'Card', description: 'Credit or debit card' },
  { id: 'cod', label: 'Cash on Delivery', description: 'Pay when the order arrives' },
] as const;

const FREE_DELIVERY_THRESHOLD = 199;

const buildAddressFromText = (rawAddress: string, userName: string, userPhone: string): Address => {
  const normalizedAddress = rawAddress.replace(/\r/g, '').trim();
  const lines = normalizedAddress.split('\n').map((l) => l.trim()).filter(Boolean);
  const street = lines[0] ?? normalizedAddress;
  const remainder = lines.slice(1).join(', ');
  const segments = remainder.split(',').map((s) => s.trim()).filter(Boolean);
  const city = segments[0] ?? 'Unknown City';
  const stateAndPincode = segments.slice(1).join(' ');
  const pincodeMatch = stateAndPincode.match(/\b(\d{6})\b/);
  const pincode = pincodeMatch?.[1] ?? '000000';
  const state = (pincodeMatch ? stateAndPincode.replace(pincodeMatch[1], '').trim() : stateAndPincode.trim()) || 'Unknown State';
  return {
    id: `addr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: userName,
    phone: userPhone,
    street, city, state, pincode,
  };
};

export function Checkout() {
  const {
    cart, clearCart, createOrder, user, addresses, addAddress,
    location, locationDetails, selectedAddress, setSelectedAddress,
    couponCode, discount, applyCoupon, removeCoupon,
    orderNotes, setOrderNotes, setReturnUrl,
  } = useStore();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [address, setAddress] = useState('');
  const [payment, setPayment] = useState<'upi' | 'card' | 'cod'>('upi');
  const [isProcessing, setIsProcessing] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');

  const subtotal = calculateCartSubtotal(cart);
  const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : 0;
  const discountAmount = couponCode ? (discount > 100 ? discount : Math.round(subtotal * discount / 100)) : 0;
  const total = Math.max(0, subtotal + deliveryFee - discountAmount);
  const itemCount = getCartItemCount(cart);
  const defaultAddress = useMemo(
    () => selectedAddress ?? addresses.find((a) => a.isDefault) ?? addresses[0] ?? null,
    [addresses, selectedAddress],
  );

  useEffect(() => {
    if (!user) {
      setReturnUrl('/checkout');
      navigate('/login');
    }
  }, [user, navigate, setReturnUrl]);

  useEffect(() => {
    if (defaultAddress) {
      setSelectedAddress(defaultAddress);
      setAddress(
        [defaultAddress.street, `${defaultAddress.city}, ${defaultAddress.state} ${defaultAddress.pincode}`]
          .filter(Boolean).join('\n'),
      );
    }
  }, [defaultAddress, setSelectedAddress]);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const coupon = COUPON_CODES[code];
    if (!coupon) {
      setCouponError('Invalid coupon code');
      return;
    }
    if (subtotal < coupon.minOrder) {
      setCouponError(`Minimum order ₹${coupon.minOrder} required`);
      return;
    }
    setCouponError('');
    applyCoupon(code, coupon.discount);
  };

  // ── COD: place order directly (existing flow) ────────────
  const handleCodOrder = async () => {
    if (cart.length === 0 || !user || !address.trim()) return;
    setIsProcessing(true);

    const deliveryAddress: Address = selectedAddress ?? buildAddressFromText(address, user.name, user.phone);
    if (!selectedAddress && address.trim()) addAddress(deliveryAddress);

    const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const orderNumber = `KXP-${Math.floor(Math.random() * 1000000).toString().padStart(6, '0')}`;

    const newOrder: Order = {
      id: orderId, orderNumber,
      items: cart.map((item) => ({ ...item })),
      totalPrice: total,
      deliveryAddress,
      status: 'confirmed',
      paymentMethod: 'cod',
      createdAt: new Date(),
      estimatedDelivery: new Date(Date.now() + 20 * 60 * 1000),
      trackingUpdates: [{
        timestamp: new Date(),
        status: 'confirmed',
        message: 'Your order has been confirmed and picking has started.',
      }],
    };

    const locationPayload = locationDetails && buildLocationPayload(
      location, locationDetails.latitude, locationDetails.longitude, locationDetails.accuracy, user.id,
    );

    const orderSyncResult = await apiService.submitOrder(
      buildOrderPayload(newOrder, newOrder.items, user, locationPayload),
    );
    if (!orderSyncResult.ok) console.warn('Order sync failed:', orderSyncResult.error);

    await new Promise((r) => setTimeout(r, 1200));
    createOrder(newOrder);
    setIsProcessing(false);
    clearCart();
    toast.success('Order placed successfully!');
    navigate(`/success?orderId=${newOrder.id}&orderNumber=${encodeURIComponent(newOrder.orderNumber)}`);
  };

  // ── UPI / Card: create Cashfree order & redirect ─────────
  const handleOnlinePayment = async () => {
    if (cart.length === 0 || !user || !address.trim()) return;

    // Prevent duplicate order creation
    if (hasActiveOrder()) {
      toast.warning('A payment is already in progress.', {
        description: 'Please complete or wait for the current payment.',
      });
      return;
    }

    setIsProcessing(true);

    const deliveryAddress: Address = selectedAddress ?? buildAddressFromText(address, user.name, user.phone);
    if (!selectedAddress && address.trim()) addAddress(deliveryAddress);

    // Backend generates order_id — we only send customer details + amount
    const payload: CreateOrderPayload = {
      customer_id: user.id,
      customer_phone: user.phone,
      order_amount: total,
    };

    try {
      const result = await createPaymentOrder(payload);

      if (!result.ok || !result.data || !result.data.success) {
        setIsProcessing(false);
        toast.error('Could not create payment order', {
          description: result.data?.message ?? result.error ?? 'Please try again.',
        });
        return;
      }

      const orderId = result.data.order_id;

      // Store pending order for post-redirect recovery
      setPendingOrder(orderId, {
        amount: total,
        paymentMethod: payment,
        items: cart.length,
      });

      // Open Cashfree checkout via official JS SDK (fixes 404 error)
      const checkoutResult = await openCashfreeCheckout(
        result.data.payment_session_id!,
        orderId,
      );

      if (!checkoutResult.success) {
        setIsProcessing(false);
        toast.error('Payment cancelled or failed', {
          description: checkoutResult.error ?? 'Please try again.',
        });
        return;
      }

      // If SDK redirected user, they'll land on /payment-status page.
      // If checkout completed in-page (rare), navigate manually.
      navigate(`/payment-status?order_id=${orderId}`);
    } catch (err) {
      setIsProcessing(false);
      toast.error('Payment failed', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  // ── Unified handler — branches on payment method ─────────
  const handleCompleteOrder = () => {
    if (payment === 'cod') {
      handleCodOrder();
    } else {
      handleOnlinePayment();
    }
  };

  if (!user) return null;

  if (cart.length === 0) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-4">
        <h2 className="text-2xl font-black text-gray-900">Cart is empty</h2>
        <p className="mt-2 text-gray-500">Add items before checkout.</p>
        <button onClick={() => navigate('/')} className="mt-6 rounded-xl bg-[#22c55e] px-6 py-3 font-semibold text-white">
          Go shopping
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-8 lg:px-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-white p-2.5 text-green-600 shadow-sm">
            <Lock size={20} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-900 sm:text-3xl">Secure checkout</h1>
            <p className="text-xs text-gray-600 sm:text-sm">{itemCount} item{itemCount === 1 ? '' : 's'}</p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-4">
            {/* Step 1: Address */}
            <motion.section
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className={`rounded-2xl border bg-white p-4 sm:p-6 ${step === 1 ? 'border-green-300' : 'border-gray-100'}`}
            >
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-black text-gray-900 sm:text-lg">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-500 text-[10px] text-white">1</span>
                  Delivery address
                </h2>
                {step > 1 && <CheckCircle2 size={18} className="text-green-500" />}
              </div>
              {step === 1 ? (
                <div className="mt-4 space-y-3">
                  {addresses.length > 0 && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {addresses.map((sa) => (
                        <button
                          key={sa.id}
                          onClick={() => {
                            setSelectedAddress(sa);
                            setAddress([sa.street, `${sa.city}, ${sa.state} ${sa.pincode}`].filter(Boolean).join('\n'));
                          }}
                          className={`rounded-xl border p-3 text-left text-sm transition-colors ${
                            selectedAddress?.id === sa.id ? 'border-green-300 bg-green-50' : 'border-gray-200 hover:border-green-200'
                          }`}
                        >
                          <p className="font-bold text-gray-900">{sa.name}</p>
                          <p className="mt-0.5 text-gray-600">{formatAddressSummary(sa.street, sa.city)}</p>
                          <p className="mt-1 text-xs text-green-700">{sa.phone}</p>
                        </button>
                      ))}
                    </div>
                  )}
                  <label className="block">
                    <span className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-gray-700">
                      <MapPin size={14} /> Full delivery address
                    </span>
                    <textarea
                      className="min-h-[100px] w-full rounded-xl border border-gray-200 bg-[#fafafa] px-3 py-2.5 text-sm outline-none focus:border-green-300 focus:bg-white"
                      placeholder="House no, street, landmark, city, state, pincode"
                      value={address}
                      onChange={(e) => { setSelectedAddress(null); setAddress(e.target.value); }}
                    />
                  </label>
                  <button
                    disabled={!address.trim()}
                    onClick={() => setStep(2)}
                    className="rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white disabled:bg-gray-300"
                  >
                    Save and continue
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex items-start justify-between gap-3">
                  <p className="whitespace-pre-line text-sm text-gray-600">{address}</p>
                  <button onClick={() => setStep(1)} className="text-sm font-semibold text-green-700 hover:underline">Edit</button>
                </div>
              )}
            </motion.section>

            {/* Step 2: Delivery timing */}
            <motion.section
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 }}
              className={`rounded-2xl border bg-white p-4 sm:p-6 ${step === 2 ? 'border-green-300' : 'border-gray-100'} ${step < 2 ? 'opacity-60' : ''}`}
            >
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-black text-gray-900 sm:text-lg">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] ${step >= 2 ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-500'}`}>2</span>
                  Delivery timing
                </h2>
                {step > 2 && <CheckCircle2 size={18} className="text-green-500" />}
              </div>
              {step === 2 ? (
                <div className="mt-4 space-y-3">
                  <button className="w-full rounded-xl border-2 border-green-300 bg-green-50 p-4 text-left">
                    <Truck size={20} className="text-green-600" />
                    <p className="mt-2 text-base font-black text-gray-900">10-20 mins</p>
                    <p className="text-sm text-gray-600">Fastest available slot</p>
                  </button>
                  <button onClick={() => setStep(3)} className="rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white">
                    Proceed to payment
                  </button>
                </div>
              ) : step > 2 ? (
                <div className="mt-3 flex items-center justify-between">
                  <p className="flex items-center gap-2 text-sm text-gray-600"><Truck size={14} className="text-green-600" /> 10-20 mins</p>
                  <button onClick={() => setStep(2)} className="text-sm font-semibold text-green-700 hover:underline">Edit</button>
                </div>
              ) : null}
            </motion.section>

            {/* Step 3: Payment */}
            <motion.section
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}
              className={`rounded-2xl border bg-white p-4 sm:p-6 ${step === 3 ? 'border-green-300' : 'border-gray-100'} ${step < 3 ? 'opacity-60' : ''}`}
            >
              <h2 className="flex items-center gap-2 text-base font-black text-gray-900 sm:text-lg">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] ${step === 3 ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-500'}`}>3</span>
                Payment method
              </h2>
              {step === 3 && (
                <div className="mt-4 space-y-2">
                  {PAYMENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id} onClick={() => setPayment(opt.id)}
                      className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors ${
                        payment === opt.id ? 'border-green-300 bg-green-50' : 'border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-gray-300">
                          {payment === opt.id && <div className="h-2 w-2 rounded-full bg-green-500" />}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{opt.label}</p>
                          <p className="text-xs text-gray-500">{opt.description}</p>
                        </div>
                      </div>
                      {opt.id === 'card' && <CreditCard size={16} className="text-gray-400" />}
                    </button>
                  ))}

                  {/* Order notes */}
                  <div className="mt-3">
                    <label className="block text-xs font-semibold text-gray-600">Special instructions (optional)</label>
                    <input
                      type="text" value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="e.g. Leave at door, extra green chillies"
                      className="mt-1 w-full rounded-lg border border-gray-200 bg-[#fafafa] px-3 py-2 text-sm outline-none focus:border-green-300"
                    />
                  </div>

                  <button
                    onClick={handleCompleteOrder} disabled={isProcessing}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#22c55e] px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#16a34a] disabled:bg-green-300 active:scale-[0.98]"
                  >
                    {isProcessing ? (<><Loader2 size={16} className="animate-spin" /> Processing...</>) : (<>Pay {formatCurrency(total)} <ChevronRight size={16} /></>)}
                  </button>
                </div>
              )}
            </motion.section>
          </div>

          {/* Order summary sidebar */}
          <aside className="relative">
            <div className="sticky top-20 space-y-4">
              <div className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-6">
                <h3 className="text-base font-black text-gray-900 sm:text-lg">Order summary</h3>
                <p className="mt-0.5 text-xs text-gray-500">{itemCount} item{itemCount === 1 ? '' : 's'}</p>

                <div className="mt-4 max-h-[240px] space-y-3 overflow-y-auto">
                  {cart.map((item) => (
                    <div key={item.id} className="flex items-center gap-2.5">
                      <img src={item.image} alt={item.name} className="h-10 w-10 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-gray-900">{item.name}</p>
                        <p className="text-[11px] text-gray-500">{item.quantity} × {formatCurrency(item.price)}</p>
                      </div>
                      <p className="text-sm font-bold text-gray-900">{formatCurrency(item.price * item.quantity)}</p>
                    </div>
                  ))}
                </div>

                {/* Coupon */}
                <div className="mt-4 border-t border-gray-100 pt-3">
                  {couponCode ? (
                    <div className="flex items-center justify-between rounded-lg bg-green-50 px-3 py-2">
                      <div className="flex items-center gap-2 text-sm font-semibold text-green-700">
                        <Tag size={14} /> {couponCode} applied
                      </div>
                      <button onClick={removeCoupon} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
                    </div>
                  ) : (
                    <div>
                      <div className="flex gap-2">
                        <input
                          type="text" value={couponInput} onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="Coupon code"
                          className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-green-300"
                        />
                        <button onClick={handleApplyCoupon} className="rounded-lg bg-[#22c55e] px-4 py-2 text-xs font-bold text-white">
                          Apply
                        </button>
                      </div>
                      {couponError && <p className="mt-1 text-xs text-rose-600">{couponError}</p>}
                      <p className="mt-1.5 text-[10px] text-gray-400">Try: FRESH10, VEGGIE20, WELCOME50</p>
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2 border-t border-gray-100 pt-3 text-sm">
                  <div className="flex items-center justify-between text-gray-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-gray-900">{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-gray-600">
                    <span>Delivery</span>
                    <span className={`font-semibold ${deliveryFee === 0 ? 'text-green-700' : 'text-gray-900'}`}>
                      {deliveryFee === 0 ? 'Free' : formatCurrency(deliveryFee)}
                    </span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex items-center justify-between text-green-700">
                      <span>Discount</span>
                      <span className="font-semibold">-{formatCurrency(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-gray-600">
                    <span>Payment</span>
                    <span className="font-semibold text-gray-900">{getPaymentLabel(payment)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-gray-100 pt-2 text-base font-black text-gray-900">
                    <span>To pay</span>
                    <span>{formatCurrency(total)}</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
