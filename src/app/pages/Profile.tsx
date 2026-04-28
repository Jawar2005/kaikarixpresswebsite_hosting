import { motion } from 'motion/react';
import { ChevronRight, Edit, Heart, LogOut, MapPin, Package, ShoppingBag, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useStore } from '../store';

export function Profile() {
  const navigate = useNavigate();
  const { user, setUser, orders, addresses, wishlist } = useStore();

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white p-4">
        <div className="text-center">
          <User size={56} className="mx-auto text-gray-200" />
          <h2 className="mt-4 text-2xl font-black text-gray-900">Not logged in</h2>
          <p className="mt-2 text-sm text-gray-500">Sign in to manage your account.</p>
          <button onClick={() => navigate('/login')} className="mt-6 rounded-xl bg-[#22c55e] px-6 py-3 font-semibold text-white">Login</button>
        </div>
      </div>
    );
  }

  const menuItems = [
    { path: '/orders', icon: Package, label: 'My Orders', detail: `${orders.length} order${orders.length === 1 ? '' : 's'}`, color: 'text-blue-600 bg-blue-50' },
    { path: '/addresses', icon: MapPin, label: 'Manage Addresses', detail: `${addresses.length} saved`, color: 'text-amber-600 bg-amber-50' },
    { path: '/wishlist', icon: Heart, label: 'Wishlist', detail: `${wishlist.length} item${wishlist.length === 1 ? '' : 's'}`, color: 'text-rose-600 bg-rose-50' },
    { path: '/edit-profile', icon: Edit, label: 'Edit Profile', detail: 'Update your info', color: 'text-purple-600 bg-purple-50' },
  ];

  const handleLogout = () => {
    setUser(null);
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-white pb-20 sm:pb-8">
      <div className="mx-auto max-w-3xl px-3 py-6 sm:px-6 lg:px-8">
        {/* Profile card */}
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#22c55e] via-[#16a34a] to-[#15803d] text-2xl font-black text-white shadow-lg shadow-green-200 sm:h-20 sm:w-20">
              {user.name[0]?.toUpperCase() ?? 'K'}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-black text-gray-900 sm:text-2xl">{user.name}</h1>
              <p className="text-sm text-gray-500">{user.email}</p>
              <p className="mt-0.5 text-xs text-gray-400">+91 {user.phone}</p>
            </div>
          </div>
        </motion.div>

        {/* Quick stats */}
        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-green-100 bg-white p-3 text-center shadow-sm">
            <p className="text-xl font-black text-gray-900">{orders.length}</p>
            <p className="text-[11px] font-semibold text-gray-500">Orders</p>
          </div>
          <div className="rounded-xl border border-green-100 bg-white p-3 text-center shadow-sm">
            <p className="text-xl font-black text-gray-900">{addresses.length}</p>
            <p className="text-[11px] font-semibold text-gray-500">Addresses</p>
          </div>
          <div className="rounded-xl border border-green-100 bg-white p-3 text-center shadow-sm">
            <p className="text-xl font-black text-gray-900">{wishlist.length}</p>
            <p className="text-[11px] font-semibold text-gray-500">Wishlist</p>
          </div>
        </div>

        {/* Menu items */}
        <div className="mt-4 space-y-2">
          {menuItems.map((menuItem) => (
            <motion.div key={menuItem.path} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}>
              <Link
                to={menuItem.path}
                className="flex items-center justify-between rounded-2xl border border-green-100 bg-white px-4 py-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${menuItem.color}`}>
                    <menuItem.icon size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">{menuItem.label}</p>
                    <p className="text-xs text-gray-500">{menuItem.detail}</p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-gray-400" />
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Continue shopping */}
        <Link
          to="/"
          className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-green-200 bg-green-50 px-5 py-3.5 text-sm font-bold text-green-700 shadow-sm transition-colors hover:bg-green-100"
        >
          <ShoppingBag size={16} />
          Continue shopping
        </Link>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 px-5 py-3 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50"
        >
          <LogOut size={16} />
          Logout
        </button>
      </div>
    </div>
  );
}
