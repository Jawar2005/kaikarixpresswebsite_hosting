import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, Clock, Headphones, MapPin, Package, Phone } from 'lucide-react';
import { useStore } from '../store';
import { formatCurrency } from '../utils/commerce';
import { ORDER_STEPS } from '../utils/orderStatus';

export function OrderTracking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getOrderById } = useStore();
  const order = id ? getOrderById(id) : undefined;
  const [countdown, setCountdown] = useState('');

  useEffect(() => {
    if (!order) return;
    const timer = setInterval(() => {
      const estDate = new Date(order.estimatedDelivery);
      const diff = Math.max(0, estDate.getTime() - Date.now());
      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setCountdown(diff <= 0 ? 'Arriving now!' : `${minutes}m ${seconds}s`);
    }, 1000);
    return () => clearInterval(timer);
  }, [order]);

  if (!order) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-4">
        <Package size={56} className="text-gray-200" />
        <h2 className="mt-4 text-2xl font-black text-gray-900">Order not found</h2>
        <Link to="/orders" className="mt-6 rounded-xl bg-[#22c55e] px-6 py-3 font-semibold text-white">View orders</Link>
      </div>
    );
  }

  const currentStepIndex = ORDER_STEPS.findIndex((s) => s.key === order.status);

  return (
    <div className="min-h-screen bg-white pb-20 sm:pb-8">
      <div className="mx-auto max-w-3xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        {/* Back */}
        <button onClick={() => navigate(-1)} className="mb-4 flex items-center gap-1.5 text-sm font-semibold text-green-700 hover:text-green-800">
          <ArrowLeft size={16} /> Back
        </button>

        {/* Countdown card */}
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#22c55e] to-[#15803d] p-5 text-white shadow-lg shadow-green-200 sm:p-7"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">Order #{order.orderNumber}</p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">{countdown || 'Calculating...'}</h1>
              <p className="mt-0.5 text-xs text-white/80">Estimated delivery countdown</p>
            </div>
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
              <Clock size={28} />
            </div>
          </div>
        </motion.div>

        {/* Status steps */}
        <div className="rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-black text-gray-900">Order progress</h2>
          <div className="mt-5 space-y-0">
            {ORDER_STEPS.map((step, index) => {
              const isCompleted = index <= currentStepIndex;
              const isCurrent = index === currentStepIndex;
              const isLast = index === ORDER_STEPS.length - 1;

              return (
                <div key={step.key} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                      isCompleted
                        ? 'bg-green-500 text-white'
                        : 'border-2 border-gray-200 bg-white text-gray-400'
                    } ${isCurrent ? 'animate-pulse-green ring-2 ring-green-200' : ''}`}>
                      {isCompleted ? <CheckCircle2 size={16} /> : <div className="h-2 w-2 rounded-full bg-gray-300" />}
                    </div>
                    {!isLast && (
                      <div className={`h-10 w-0.5 ${isCompleted ? 'bg-green-300' : 'bg-gray-200'}`} />
                    )}
                  </div>
                  <div className="pb-8">
                    <p className={`text-sm font-bold ${isCompleted ? 'text-gray-900' : 'text-gray-400'}`}>{step.label}</p>
                    <p className="text-xs text-gray-500">{step.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Delivery address */}
        <div className="mt-4 rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-6">
          <h3 className="flex items-center gap-2 text-sm font-black text-gray-900"><MapPin size={14} /> Delivery address</h3>
          <p className="mt-2 text-sm text-gray-600">
            {order.deliveryAddress.name} · {order.deliveryAddress.phone}<br />
            {order.deliveryAddress.street}<br />
            {order.deliveryAddress.city}, {order.deliveryAddress.state} {order.deliveryAddress.pincode}
          </p>
        </div>

        {/* Order items */}
        <div className="mt-4 rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-6">
          <h3 className="text-sm font-black text-gray-900">
            {order.items.length} item{order.items.length === 1 ? '' : 's'}
          </h3>
          <div className="mt-3 divide-y divide-gray-100">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 py-2">
                <img src={item.image} alt={item.name} className="h-10 w-10 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-gray-900">{item.name}</p>
                  <p className="text-xs text-gray-500">{item.quantity} × {formatCurrency(item.price)}</p>
                </div>
                <p className="text-sm font-bold text-gray-900">{formatCurrency(item.price * item.quantity)}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 text-base font-black text-gray-900">
            <span>Total</span>
            <span>{formatCurrency(order.totalPrice)}</span>
          </div>
        </div>

        {/* Help */}
        <div className="mt-4 rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-6">
          <h3 className="flex items-center gap-2 text-sm font-black text-gray-900"><Headphones size={14} /> Need help?</h3>
          <p className="mt-1 text-xs text-gray-500">Our team is here to assist with your order.</p>
          <div className="mt-3 flex gap-3">
            <a href="tel:+919876543210" className="inline-flex items-center gap-1.5 rounded-xl border border-green-200 px-3 py-2 text-xs font-semibold text-green-700 hover:bg-green-50">
              <Phone size={12} /> Call us
            </a>
            <button className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-800">
              <Headphones size={12} /> Chat support
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
