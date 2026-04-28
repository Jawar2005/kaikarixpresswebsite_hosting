import { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Edit, MapPin, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Address, useStore } from '../store';

const EMPTY_FORM: Omit<Address, 'id'> = {
  name: '',
  phone: '',
  street: '',
  city: '',
  state: '',
  pincode: '',
  isDefault: false,
};

export function ManageAddresses() {
  const navigate = useNavigate();
  const { addresses, addAddress, deleteAddress, updateAddress, user, selectedAddress, setSelectedAddress } =
    useStore();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Omit<Address, 'id'>>(EMPTY_FORM);

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="text-center">
          <MapPin size={64} className="mx-auto text-gray-300" />
          <h2 className="mt-4 text-2xl font-black text-gray-900">Please login</h2>
          <button
            onClick={() => navigate('/login')}
            className="mt-6 rounded-2xl bg-green-500 px-6 py-3 font-semibold text-white shadow-sm shadow-green-200"
          >
            Go to login
          </button>
        </div>
      </div>
    );
  }

  const resetForm = () => {
    setFormData(EMPTY_FORM);
    setIsAdding(false);
    setEditingId(null);
  };

  const handleSaveAddress = () => {
    const isValid = Object.values(formData).every((value) =>
      typeof value === 'boolean' ? true : value.trim().length > 0,
    );

    if (!isValid) {
      return;
    }

    if (editingId) {
      updateAddress(editingId, { id: editingId, ...formData });
    } else {
      addAddress({ id: Date.now().toString(), ...formData });
    }

    resetForm();
  };

  const handleEdit = (address: Address) => {
    setEditingId(address.id);
    setIsAdding(false);
    setFormData({
      name: address.name,
      phone: address.phone,
      street: address.street,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      isDefault: address.isDefault ?? false,
    });
  };

  return (
    <div className="min-h-screen bg-white pb-8">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
        >
          <div>
            <div className="flex items-center gap-3">
              <MapPin size={30} className="text-green-500" />
              <h1 className="text-3xl font-black text-gray-900">Manage addresses</h1>
            </div>
            <p className="mt-2 text-sm text-gray-600">Save delivery spots and choose the one you want at checkout.</p>
          </div>

          <button
            onClick={() => {
              setIsAdding((current) => !current);
              setEditingId(null);
              setFormData(EMPTY_FORM);
            }}
            className="inline-flex items-center gap-2 rounded-2xl bg-green-500 px-5 py-3 font-semibold text-white shadow-sm shadow-green-200 transition-colors hover:bg-green-600"
          >
            <Plus size={18} />
            Add address
          </button>
        </motion.div>

        {(isAdding || editingId) && (
          <motion.section
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-6 rounded-[2rem] border border-green-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-xl font-black text-gray-900">{editingId ? 'Edit address' : 'Add new address'}</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <input
                type="text"
                placeholder="Full name"
                value={formData.name}
                onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                className="rounded-2xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-green-300 focus:bg-white"
              />
              <input
                type="tel"
                placeholder="Phone number"
                value={formData.phone}
                onChange={(event) => setFormData({ ...formData, phone: event.target.value.replace(/\D/g, '') })}
                className="rounded-2xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-green-300 focus:bg-white"
              />
              <input
                type="text"
                placeholder="Street address"
                value={formData.street}
                onChange={(event) => setFormData({ ...formData, street: event.target.value })}
                className="rounded-2xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-green-300 focus:bg-white md:col-span-2"
              />
              <input
                type="text"
                placeholder="City"
                value={formData.city}
                onChange={(event) => setFormData({ ...formData, city: event.target.value })}
                className="rounded-2xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-green-300 focus:bg-white"
              />
              <input
                type="text"
                placeholder="State"
                value={formData.state}
                onChange={(event) => setFormData({ ...formData, state: event.target.value })}
                className="rounded-2xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-green-300 focus:bg-white"
              />
              <input
                type="text"
                placeholder="Pincode"
                value={formData.pincode}
                onChange={(event) => setFormData({ ...formData, pincode: event.target.value.replace(/\D/g, '') })}
                className="rounded-2xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-green-300 focus:bg-white"
              />
            </div>

            <label className="mt-5 flex items-center gap-2 text-sm font-medium text-gray-700">
              <input
                type="checkbox"
                checked={formData.isDefault ?? false}
                onChange={(event) => setFormData({ ...formData, isDefault: event.target.checked })}
                className="h-4 w-4 accent-green-500"
              />
              Make this my default address
            </label>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button
                onClick={handleSaveAddress}
                className="rounded-2xl bg-green-500 px-5 py-3 font-semibold text-white transition-colors hover:bg-green-600"
              >
                {editingId ? 'Update address' : 'Save address'}
              </button>
              <button
                onClick={resetForm}
                className="rounded-2xl bg-gray-100 px-5 py-3 font-semibold text-gray-700 transition-colors hover:bg-gray-200"
              >
                Cancel
              </button>
            </div>
          </motion.section>
        )}

        {addresses.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-[2rem] border border-green-100 bg-white p-12 text-center shadow-sm"
          >
            <MapPin size={60} className="mx-auto text-gray-300" />
            <h3 className="mt-4 text-xl font-black text-gray-900">No addresses saved yet</h3>
            <p className="mt-2 text-gray-600">Add your first address to speed up checkout.</p>
          </motion.div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {addresses.map((address) => {
              const isSelected = selectedAddress?.id === address.id;

              return (
                <motion.div
                  key={address.id}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`rounded-[2rem] border bg-white p-6 shadow-sm transition-all ${
                    isSelected ? 'border-green-300 shadow-green-100/50' : 'border-green-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      {address.isDefault && (
                        <div className="mb-3 inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-bold text-green-700">
                          <Check size={12} />
                          Default
                        </div>
                      )}
                      <h3 className="text-lg font-black text-gray-900">{address.name}</h3>
                      <p className="mt-2 text-sm leading-6 text-gray-600">
                        {address.street}
                        <br />
                        {address.city}, {address.state} {address.pincode}
                      </p>
                      <p className="mt-3 text-sm font-semibold text-gray-700">{address.phone}</p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                    <button
                      onClick={() => setSelectedAddress(address)}
                      className={`rounded-2xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                        isSelected
                          ? 'bg-green-500 text-white'
                          : 'bg-green-50 text-green-700 hover:bg-green-100'
                      }`}
                    >
                      {isSelected ? 'Selected for checkout' : 'Use at checkout'}
                    </button>
                    <button
                      onClick={() => handleEdit(address)}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-700 transition-colors hover:bg-sky-100"
                    >
                      <Edit size={15} />
                      Edit
                    </button>
                    <button
                      onClick={() => deleteAddress(address.id)}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                    >
                      <Trash2 size={15} />
                      Delete
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

