import { useEffect, useState } from 'react';
import { BadgePercent, CheckCircle2, Loader2, Sparkles, Tag, XCircle } from 'lucide-react';
import { apiService, buildLocationPayload, buildPriceRequestPayload } from '../services/api';
import type { CartItem, PriceRequest } from '../store';
import { useStore } from '../store';
import { formatCurrency } from '../utils/commerce';

interface PriceRequestCardProps {
  item: CartItem;
  priceRequest?: PriceRequest;
}

export function PriceRequestCard({ item, priceRequest }: PriceRequestCardProps) {
  const { user, location, locationDetails, createPriceRequest, applyAcceptedOffer, removePriceRequest } = useStore();
  const [requestedPrice, setRequestedPrice] = useState(item.price);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    setRequestedPrice(priceRequest?.requestedPrice ?? item.price);
  }, [item.price, priceRequest?.requestedPrice]);

  const minimumSuggestedPrice = Math.max(1, Math.floor(item.price * 0.8));
  const canSubmit = requestedPrice >= minimumSuggestedPrice && requestedPrice < item.price;

  const syncLocationPayload =
    locationDetails &&
    buildLocationPayload(
      location,
      locationDetails.latitude,
      locationDetails.longitude,
      locationDetails.accuracy,
      user?.id,
    );

  const handleRequestPrice = async () => {
    if (!user || !canSubmit || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setSyncMessage(null);

    createPriceRequest(
      item.id,
      item.name,
      item.quantity,
      item.originalPrice ?? item.price,
      requestedPrice,
      user.id,
    );

    const draftRequest: PriceRequest = {
      id: `req-${Date.now()}`,
      cartItemId: item.id,
      productId: item.id,
      productName: item.name,
      quantity: item.quantity,
      originalPrice: item.originalPrice ?? item.price,
      requestedPrice,
      status: 'pending',
      requestedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
      userId: user.id,
    };

    const response = await apiService.submitPriceRequest(
      buildPriceRequestPayload(draftRequest, item, user, syncLocationPayload),
    );

    if (!response.ok) {
      setSyncMessage('Saved locally. Backend sync will work once price-request endpoint is available.');
      console.warn('Price request sync failed:', response.error);
    } else {
      setSyncMessage('Best-price request sent to backend.');
    }

    setIsSubmitting(false);
  };

  if (!user) {
    return (
      <div className="rounded-2xl border border-dashed border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
        Sign in to ask for the best price on this item.
      </div>
    );
  }

  if (priceRequest?.status === 'pending') {
    return (
      <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-sky-900">
          <Loader2 size={16} className="animate-spin" />
          Checking your best price
        </div>
        <p className="mt-1 text-sm text-sky-800">
          We sent your request for {formatCurrency(priceRequest.requestedPrice)}. This usually takes a few seconds.
        </p>
      </div>
    );
  }

  if (priceRequest?.status === 'accepted') {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-green-900">
          <CheckCircle2 size={16} />
          Better price applied
        </div>
        <p className="mt-1 text-sm text-green-800">
          This item is now locked at {formatCurrency(priceRequest.requestedPrice)} in your cart.
        </p>
      </div>
    );
  }

  if (priceRequest?.status === 'counter-offer' && priceRequest.counterOfferPrice) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
          <Sparkles size={16} />
          Counter offer available
        </div>
        <p className="mt-1 text-sm text-amber-800">
          The store can do {formatCurrency(priceRequest.counterOfferPrice)} for this item.
        </p>
        <div className="mt-3 flex gap-2">
          <button
            onClick={() => applyAcceptedOffer(priceRequest.id)}
            className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-600"
          >
            Accept offer
          </button>
          <button
            onClick={() => removePriceRequest(priceRequest.id)}
            className="rounded-xl border border-amber-200 bg-white px-4 py-2 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100"
          >
            Maybe later
          </button>
        </div>
      </div>
    );
  }

  if (priceRequest?.status === 'rejected') {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-rose-900">
          <XCircle size={16} />
          Request not approved
        </div>
        <p className="mt-1 text-sm text-rose-800">
          Try a price closer to {formatCurrency(item.price)} for a better chance of approval.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-green-200 bg-[linear-gradient(135deg,#f0fdf4_0%,#fffdfd_100%)] px-4 py-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-green-800">
        <BadgePercent size={16} />
        Ask for your best price
      </div>
      <p className="mt-1 text-sm text-green-700">
        Request a lower price for this cart item. Suggested floor: {formatCurrency(minimumSuggestedPrice)}.
      </p>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex-1">
          <span className="sr-only">Requested price</span>
          <div className="flex items-center gap-2 rounded-xl border border-white bg-white px-3 py-2 shadow-sm">
            <Tag size={16} className="text-[#22c55e]" />
            <span className="text-sm font-semibold text-gray-500">Price</span>
            <input
              type="number"
              min={minimumSuggestedPrice}
              max={item.price - 1}
              step={1}
              value={requestedPrice}
              onChange={(event) => setRequestedPrice(Number(event.target.value))}
              className="w-full bg-transparent text-right text-sm font-semibold text-gray-900 outline-none"
            />
          </div>
        </label>

        <button
          onClick={handleRequestPrice}
          disabled={!canSubmit || isSubmitting}
          className="rounded-xl bg-[#22c55e] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#16a34a] disabled:cursor-not-allowed disabled:bg-green-200"
        >
          {isSubmitting ? 'Sending...' : 'Request price'}
        </button>
      </div>

      {syncMessage && <p className="mt-3 text-xs font-medium text-gray-500">{syncMessage}</p>}
    </div>
  );
}
