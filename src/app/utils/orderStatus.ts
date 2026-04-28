import type { Order } from '../store';

export const ORDER_STEPS: Array<{
  key: Order['status'];
  label: string;
  description: string;
}> = [
  { key: 'confirmed', label: 'Order Confirmed', description: 'Your order has been placed and confirmed' },
  { key: 'preparing', label: 'Picking & Packing', description: 'Items are being picked fresh for you' },
  { key: 'on-the-way', label: 'Out for Delivery', description: 'Your order is on the way!' },
  { key: 'delivered', label: 'Delivered', description: 'Enjoy your fresh veggies!' },
];

export const ORDER_PROGRESS_STEPS = ORDER_STEPS;

export const ORDER_STATUS_META: Record<
  Order['status'],
  {
    label: string;
    color: string;
    badgeClassName: string;
    accentClassName: string;
  }
> = {
  pending: {
    label: 'Pending',
    color: 'text-amber-600',
    badgeClassName: 'bg-amber-100 text-amber-800',
    accentClassName: 'text-amber-600',
  },
  confirmed: {
    label: 'Confirmed',
    color: 'text-sky-600',
    badgeClassName: 'bg-sky-100 text-sky-800',
    accentClassName: 'text-sky-600',
  },
  preparing: {
    label: 'Preparing',
    color: 'text-violet-600',
    badgeClassName: 'bg-violet-100 text-violet-800',
    accentClassName: 'text-violet-600',
  },
  'on-the-way': {
    label: 'On the Way',
    color: 'text-orange-600',
    badgeClassName: 'bg-orange-100 text-orange-800',
    accentClassName: 'text-orange-600',
  },
  delivered: {
    label: 'Delivered',
    color: 'text-green-600',
    badgeClassName: 'bg-green-100 text-green-800',
    accentClassName: 'text-green-600',
  },
  cancelled: {
    label: 'Cancelled',
    color: 'text-rose-600',
    badgeClassName: 'bg-rose-100 text-rose-800',
    accentClassName: 'text-rose-600',
  },
};
