import { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Send, X } from 'lucide-react';
import { useStore, type CartItem } from '../store';
import { formatCurrency } from '../utils/commerce';

interface PriceRequestModalProps {
  item: CartItem;
  isOpen: boolean;
  onClose: () => void;
}

type ModalView = 'form' | 'pending' | 'accepted' | 'rejected' | 'counter-offer';

export function PriceRequestModal({ item, isOpen, onClose }: PriceRequestModalProps) {
  const { user, createPriceRequest, getPriceRequestsByCartItem, applyAcceptedOffer, removePriceRequest } = useStore();
  const [priceValue, setPriceValue] = useState('');
  const [note, setNote] = useState('');
  const [view, setView] = useState<ModalView>('form');
  const inputRef = useRef<HTMLInputElement>(null);

  const currentPrice = item.price;
  const originalPrice = item.originalPrice ?? item.price;
  const enteredPrice = Number(priceValue) || 0;
  const savings = currentPrice - enteredPrice;

  const existingRequest = getPriceRequestsByCartItem(item.id);

  // Reset when modal opens
  useEffect(() => {
    if (isOpen) {
      const defaultPrice = Math.max(1, currentPrice - 2);
      setPriceValue(String(defaultPrice));
      setNote('');

      // Check if there's already a request result to show
      if (existingRequest) {
        if (existingRequest.status === 'accepted') setView('accepted');
        else if (existingRequest.status === 'rejected') setView('rejected');
        else if (existingRequest.status === 'counter-offer') setView('counter-offer');
        else if (existingRequest.status === 'pending') setView('pending');
        else setView('form');
      } else {
        setView('form');
      }

      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen, currentPrice, existingRequest]);

  // Listen for price request status changes when pending
  useEffect(() => {
    if (view === 'pending' && existingRequest) {
      if (existingRequest.status === 'accepted') setView('accepted');
      else if (existingRequest.status === 'rejected') setView('rejected');
      else if (existingRequest.status === 'counter-offer') setView('counter-offer');
    }
  }, [view, existingRequest]);

  const handleSubmit = () => {
    if (!user || enteredPrice <= 0 || enteredPrice >= currentPrice) return;

    createPriceRequest(
      item.id,
      item.name,
      item.quantity,
      originalPrice,
      enteredPrice,
      user.id,
    );
    setView('pending');
  };

  const handleAcceptCounter = () => {
    if (existingRequest) {
      applyAcceptedOffer(existingRequest.id);
      setView('accepted');
    }
  };

  const handleClose = () => {
    onClose();
  };

  const handleDone = () => {
    onClose();
  };

  const handleDeclineCounter = () => {
    if (existingRequest) {
      removePriceRequest(existingRequest.id);
    }
    onClose();
  };

  const isValidPrice = enteredPrice > 0 && enteredPrice < currentPrice;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black"
            onClick={handleClose}
          />

          {/* Bottom sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed inset-x-0 bottom-0 z-[60] max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white"
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-gray-100 bg-white px-5 py-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                  <line x1="7" y1="7" x2="7.01" y2="7" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-gray-900">Ask for Your Best Price</h3>
                <p className="text-sm text-gray-500 truncate">{item.name}</p>
              </div>
              <button
                onClick={handleClose}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200"
              >
                <X size={16} />
              </button>
            </div>

            {/* Content */}
            <div className="px-5 py-5">
              {/* ── FORM VIEW ── */}
              {view === 'form' && (
                <div>
                  {/* Current price */}
                  <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3">
                    <span className="text-sm font-medium text-gray-600">Current Price</span>
                    <span className="text-lg font-extrabold text-gray-900">{formatCurrency(currentPrice)}</span>
                  </div>

                  {/* Price input */}
                  <div className="mt-5">
                    <label className="text-sm font-bold text-gray-900">Your Best Price</label>
                    <div className={`mt-2 flex items-center justify-between rounded-xl border-2 px-4 py-3 transition-colors ${
                      isValidPrice ? 'border-green-400 bg-green-50/30' : 'border-gray-200 bg-white'
                    }`}>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-medium text-gray-400">₹</span>
                        <input
                          ref={inputRef}
                          type="number"
                          value={priceValue}
                          onChange={(e) => setPriceValue(e.target.value)}
                          className="w-24 border-none bg-transparent text-2xl font-extrabold text-gray-900 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          placeholder="0"
                          min={1}
                          max={currentPrice - 1}
                        />
                      </div>
                      {isValidPrice && savings > 0 && (
                        <span className="rounded-full bg-[#22c55e] px-3 py-1 text-xs font-bold text-white">
                          Save {formatCurrency(savings)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Tip */}
                  <p className="mt-3 text-xs text-gray-500">
                    💡 Tip: Prices within ₹2 discount are usually accepted instantly
                  </p>

                  {/* Note for shop owner */}
                  <div className="mt-5">
                    <label className="text-sm font-bold text-gray-900">Note for Shop Owner (Optional)</label>
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="E.g. Regular customer, bulk order..."
                      className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 outline-none placeholder:text-gray-400 focus:border-green-300"
                      rows={3}
                    />
                  </div>

                  {/* Submit button */}
                  <button
                    onClick={handleSubmit}
                    disabled={!isValidPrice || !user}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#22c55e] py-4 text-base font-bold text-white transition-colors hover:bg-[#16a34a] disabled:bg-gray-200 disabled:text-gray-400 active:scale-[0.98]"
                  >
                    <Send size={18} />
                    Request Best Price
                  </button>
                </div>
              )}

              {/* ── PENDING VIEW ── */}
              {view === 'pending' && (
                <div className="flex flex-col items-center py-8 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-50">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
                    >
                      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round">
                        <path d="M12 2a10 10 0 0 1 10 10" />
                      </svg>
                    </motion.div>
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold text-gray-900">Checking with seller...</h3>
                  <p className="mt-2 text-sm text-gray-500">
                    We're checking if the seller can offer {formatCurrency(enteredPrice)} for {item.name}
                  </p>
                </div>
              )}

              {/* ── ACCEPTED VIEW ── */}
              {view === 'accepted' && (
                <div className="flex flex-col items-center py-8 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
                    <Check size={40} className="text-[#22c55e]" strokeWidth={3} />
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold text-gray-900">Price Accepted!</h3>
                  <p className="mt-2 text-sm text-gray-500">
                    Great! Your price of {formatCurrency(existingRequest?.requestedPrice ?? enteredPrice)} is accepted! 🎉
                  </p>

                  <button
                    onClick={handleDone}
                    className="mt-8 w-48 rounded-2xl border-2 border-gray-200 bg-white py-3 text-base font-bold text-gray-900 transition-colors hover:bg-gray-50"
                  >
                    Done
                  </button>
                </div>
              )}

              {/* ── REJECTED / COUNTER OFFER VIEW ── */}
              {view === 'rejected' && (
                <div className="flex flex-col items-center py-6 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-rose-100">
                    <X size={40} className="text-rose-500" strokeWidth={3} />
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold text-gray-900">Price Too Low</h3>
                  <p className="mt-2 text-sm text-gray-500">
                    Sorry, your requested price was too low.
                  </p>

                  <button
                    onClick={handleClose}
                    className="mt-8 w-48 rounded-2xl border-2 border-gray-200 bg-white py-3 text-base font-bold text-gray-900 transition-colors hover:bg-gray-50"
                  >
                    Close
                  </button>
                </div>
              )}

              {view === 'counter-offer' && existingRequest?.counterOfferPrice && (
                <div className="flex flex-col items-center py-6 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-rose-100">
                    <X size={40} className="text-rose-500" strokeWidth={3} />
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold text-gray-900">Price Too Low</h3>
                  <p className="mt-2 text-sm text-gray-500">
                    Sorry, {formatCurrency(existingRequest.requestedPrice)} is too low. The best we can offer is {formatCurrency(existingRequest.counterOfferPrice)}.
                  </p>

                  {/* Counter offer card */}
                  <div className="mt-6 w-full rounded-2xl bg-amber-50 px-5 py-5">
                    <p className="text-sm font-bold text-[#22c55e]">Counter Offer</p>
                    <p className="mt-1 text-3xl font-extrabold text-gray-900">
                      {formatCurrency(existingRequest.counterOfferPrice)}
                    </p>
                    <button
                      onClick={handleAcceptCounter}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#22c55e] px-8 py-3 text-sm font-bold text-white transition-colors hover:bg-[#16a34a]"
                    >
                      <Check size={16} />
                      Accept {formatCurrency(existingRequest.counterOfferPrice)}
                    </button>
                  </div>

                  <button
                    onClick={handleDeclineCounter}
                    className="mt-5 w-48 rounded-2xl border-2 border-gray-200 bg-white py-3 text-base font-bold text-gray-900 transition-colors hover:bg-gray-50"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
