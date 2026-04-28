import { motion } from 'motion/react';
import { Package, RotateCcw, ShoppingBag, Truck } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useStore } from '../store';
import { formatCurrency } from '../utils/commerce';

export function Orders() {
  const navigate = useNavigate();
  const { orders, addToCart } = useStore();

  const handleReOrder = (orderId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    for (const item of order.items) {
      addToCart({ ...item, quantity: undefined as unknown as number } as unknown as import('../store').Product);
    }
    navigate('/');
  };

  if (orders.length === 0) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-4">
        <Package size={56} className="text-gray-200" />
        <h2 className="mt-4 text-2xl font-black text-gray-900">No orders yet</h2>
        <p className="mt-2 text-sm text-gray-500">Your order history will appear here.</p>
        <Link to="/" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#22c55e] px-6 py-3 text-sm font-semibold text-white shadow-sm">
          <ShoppingBag size={16} /> Start shopping
        </Link>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    pending: 'bg-amber-100 text-amber-800',
    confirmed: 'bg-blue-100 text-blue-800',
    preparing: 'bg-purple-100 text-purple-800',
    'on-the-way': 'bg-teal-100 text-teal-800',
    delivered: 'bg-green-100 text-green-800',
    cancelled: 'bg-rose-100 text-rose-800',
  };

  return (
    <div className="min-h-screen bg-white pb-20 sm:pb-8">
      <div className="mx-auto max-w-4xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-2">
            <Package size={24} className="text-[#22c55e]" />
            <h1 className="text-2xl font-black text-gray-900 sm:text-3xl">My Orders</h1>
          </div>
          <p className="mt-1 text-sm text-gray-600">{orders.length} order{orders.length === 1 ? '' : 's'}</p>
        </motion.div>

        <div className="mt-4 space-y-3 sm:mt-6">
          {orders.map((order) => {
            const orderDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
              year: 'numeric', month: 'short', day: 'numeric',
            });

            return (
              <motion.div key={order.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Order #{order.orderNumber}</p>
                    <p className="text-xs text-gray-500">{orderDate}</p>
                  </div>
                  <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold capitalize ${statusColors[order.status] ?? 'bg-gray-100 text-gray-700'}`}>
                    {order.status.replace(/-/g, ' ')}
                  </span>
                </div>

                {/* Items preview */}
                <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {order.items.slice(0, 5).map((item) => (
                    <img key={item.id} src={item.image} alt={item.name} className="h-12 w-12 shrink-0 rounded-lg object-cover sm:h-14 sm:w-14" />
                  ))}
                  {order.items.length > 5 && (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-xs font-bold text-gray-600">
                      +{order.items.length - 5}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <p className="text-lg font-black text-gray-900">{formatCurrency(order.totalPrice)}</p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleReOrder(order.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-green-200 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-50"
                    >
                      <RotateCcw size={12} /> Reorder
                    </button>
                    <Link
                      to={`/order/${order.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
                    >
                      <Truck size={12} /> Track
                    </Link>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
