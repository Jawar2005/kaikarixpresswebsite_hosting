import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
  category: string;
  isOrganic?: boolean;
  unit: string;
  rating?: number; // 0-5
  reviewCount?: number; // number of reviews
  isBestseller?: boolean; // bestseller badge
}

export interface CartItem extends Product {
  quantity: number;
}

export interface Address {
  id: string;
  name: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  items: CartItem[];
  totalPrice: number;
  deliveryAddress: Address;
  status: 'pending' | 'confirmed' | 'preparing' | 'on-the-way' | 'delivered' | 'cancelled';
  paymentMethod: string;
  createdAt: Date | string;
  estimatedDelivery: Date | string;
  trackingUpdates: TrackingUpdate[];
}

export interface TrackingUpdate {
  timestamp: Date | string;
  status: string;
  message: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  profileImage?: string;
  joinedAt?: string;
}

export interface LocationDetails {
  latitude: number;
  longitude: number;
  accuracy?: number;
  capturedAt: string;
}

export interface PriceRequest {
  id: string;
  cartItemId: string;
  productId: string;
  productName: string;
  quantity: number;
  originalPrice: number;
  requestedPrice: number;
  status: 'pending' | 'accepted' | 'rejected' | 'counter-offer';
  counterOfferPrice?: number;
  requestedAt: Date | string;
  respondedAt?: Date | string;
  expiresAt: Date | string;
  userId: string;
}

interface AppState {
  cart: CartItem[];
  isCartOpen: boolean;
  location: string;
  locationDetails: LocationDetails | null;
  user: UserProfile | null;
  products: Product[];
  isLoadingProducts: boolean;
  productsError: string | null;
  addresses: Address[];
  orders: Order[];
  selectedAddress: Address | null;
  priceRequests: PriceRequest[];
  wishlist: string[]; // Product IDs
  recentlyViewed: string[]; // Product IDs
  couponCode: string | null;
  discount: number;
  orderNotes: string;
  returnUrl: string | null;
  addToCart: (product: Product) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  toggleCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  setLocation: (loc: string) => void;
  setLocationDetails: (details: LocationDetails | null) => void;
  clearCart: () => void;
  setUser: (user: UserProfile | null) => void;
  updateUser: (updates: Partial<UserProfile>) => void;
  setProducts: (products: Product[]) => void;
  setIsLoadingProducts: (loading: boolean) => void;
  setProductsError: (error: string | null) => void;
  addAddress: (address: Address) => void;
  updateAddress: (id: string, address: Address) => void;
  deleteAddress: (id: string) => void;
  setSelectedAddress: (address: Address | null) => void;
  createOrder: (order: Order) => void;
  getOrders: () => Order[];
  getOrderById: (id: string) => Order | undefined;
  updateOrderStatus: (id: string, status: Order['status']) => void;
  createPriceRequest: (productId: string, productName: string, quantity: number, originalPrice: number, requestedPrice: number, userId: string) => void;
  respondToPriceRequest: (requestId: string, status: 'accepted' | 'rejected' | 'counter-offer', counterOfferPrice?: number) => void;
  applyAcceptedOffer: (requestId: string) => void;
  removePriceRequest: (requestId: string) => void;
  getPriceRequestsByCartItem: (productId: string) => PriceRequest | undefined;
  addToWishlist: (productId: string) => void;
  removeFromWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
  addRecentlyViewed: (productId: string) => void;
  applyCoupon: (code: string, discountAmount: number) => void;
  removeCoupon: () => void;
  setOrderNotes: (notes: string) => void;
  setReturnUrl: (url: string | null) => void;
}

const normalizeAddresses = (addresses: Address[]) => {
  const defaultAddress = addresses.find((address) => address.isDefault) ?? addresses[0];

  return addresses.map((address) => ({
    ...address,
    isDefault: defaultAddress ? address.id === defaultAddress.id : false,
  }));
};

/* Each "Ask for Best Price" always reduces ₹2 from the current price */
const PRICE_REDUCTION_AMOUNT = 2;

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
  cart: [],
  isCartOpen: false,
  location: 'Detecting location...',
  locationDetails: null,
  user: null,
  products: [],
  isLoadingProducts: false,
  productsError: null,
  addresses: [],
  orders: [],
  selectedAddress: null,
  priceRequests: [],
  wishlist: [],
  recentlyViewed: [],
  couponCode: null,
  discount: 0,
  orderNotes: '',
  returnUrl: null,

  addToCart: (product) =>
    set((state) => {
      const existing = state.cart.find((item) => item.id === product.id);
      if (existing) {
        return {
          cart: state.cart.map((item) =>
            item.id === product.id
              ? { ...item, quantity: item.quantity + 1 }
              : item
          ),
        };
      }
      return { cart: [...state.cart, { ...product, quantity: 1 }] };
    }),

  removeFromCart: (productId) =>
    set((state) => ({
      cart: state.cart.filter((item) => item.id !== productId),
      priceRequests: state.priceRequests.filter((request) => request.cartItemId !== productId),
    })),

  updateQuantity: (productId, quantity) =>
    set((state) => ({
      cart: state.cart
        .map((item) =>
          item.id === productId
            ? { ...item, quantity: Math.max(0, quantity) }
            : item
        )
        .filter((item) => item.quantity > 0),
      priceRequests:
        quantity > 0
          ? state.priceRequests
          : state.priceRequests.filter((request) => request.cartItemId !== productId),
    })),

  toggleCart: () =>
    set((state) => {
      const next = !state.isCartOpen;
      if (next) {
        document.body.classList.add('cart-open');
      } else {
        document.body.classList.remove('cart-open');
      }
      return { isCartOpen: next };
    }),

  openCart: () => {
    document.body.classList.add('cart-open');
    set({ isCartOpen: true });
  },

  closeCart: () => {
    document.body.classList.remove('cart-open');
    set({ isCartOpen: false });
  },

  setLocation: (loc) =>
    set({
      location: loc,
    }),

  setLocationDetails: (details) =>
    set({
      locationDetails: details,
    }),

  clearCart: () => {
    document.body.classList.remove('cart-open');
    set({
      cart: [],
      isCartOpen: false,
      priceRequests: [],
      couponCode: null,
      discount: 0,
      orderNotes: '',
    });
  },

  setUser: (user) =>
    set({
      user,
    }),

  updateUser: (updates) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...updates } : state.user,
    })),

  setProducts: (products) =>
    set({
      products,
    }),

  setIsLoadingProducts: (loading) =>
    set({
      isLoadingProducts: loading,
    }),

  setProductsError: (error) =>
    set({
      productsError: error,
    }),

  addAddress: (address) =>
    set((state) => {
      const shouldBeDefault = address.isDefault || state.addresses.length === 0;
      const nextAddresses = normalizeAddresses([
        ...state.addresses,
        { ...address, isDefault: shouldBeDefault },
      ]);
      const nextSelectedAddress =
        nextAddresses.find((item) => item.id === address.id) ??
        nextAddresses.find((item) => item.isDefault) ??
        null;

      return {
        addresses: nextAddresses,
        selectedAddress: nextSelectedAddress,
      };
    }),

  updateAddress: (id, address) =>
    set((state) => {
      const nextAddresses = normalizeAddresses(
        state.addresses.map((addr) => (addr.id === id ? address : addr)),
      );

      return {
        addresses: nextAddresses,
        selectedAddress:
          nextAddresses.find((addr) => addr.id === id) ??
          nextAddresses.find((addr) => addr.isDefault) ??
          null,
      };
    }),

  deleteAddress: (id) =>
    set((state) => {
      const nextAddresses = normalizeAddresses(
        state.addresses.filter((addr) => addr.id !== id),
      );

      return {
        addresses: nextAddresses,
        selectedAddress:
          state.selectedAddress?.id === id
            ? nextAddresses.find((addr) => addr.isDefault) ?? null
            : state.selectedAddress,
      };
    }),

  setSelectedAddress: (address) =>
    set({
      selectedAddress: address,
    }),

  createOrder: (order) =>
    set((state) => ({
      orders: [order, ...state.orders],
    })),

  getOrders: () => {
    return get().orders;
  },

  getOrderById: (id) => {
    return get().orders.find((order) => order.id === id);
  },

  updateOrderStatus: (id, status) =>
    set((state) => ({
      orders: state.orders.map((order) =>
        order.id === id ? { ...order, status } : order
      ),
    })),

  createPriceRequest: (productId, productName, quantity, originalPrice, requestedPrice, userId) => {
    const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    const expiresAt = new Date(Date.now() + 2 * 60 * 1000);

    const currentCartItem = get().cart.find((item) => item.id === productId);
    const currentPrice = currentCartItem?.price ?? originalPrice;

    set((state) => ({
      priceRequests: [
        ...state.priceRequests.filter((request) => request.cartItemId !== productId),
        {
          id: requestId,
          cartItemId: productId,
          productId,
          productName,
          quantity,
          originalPrice: currentCartItem?.originalPrice ?? originalPrice,
          requestedPrice,
          status: 'pending',
          requestedAt: new Date(),
          expiresAt,
          userId,
        },
      ],
    }));

    // Simulate seller response after 2s
    setTimeout(() => {
      set((state) => {
        const currentRequest = state.priceRequests.find((request) => request.id === requestId);
        if (!currentRequest || currentRequest.status !== 'pending') {
          return state;
        }

        const discount = currentPrice - requestedPrice;
        const discountPct = (discount / currentPrice) * 100;

        // Within ₹2 or ~3% → auto-accept
        if (discount <= PRICE_REDUCTION_AMOUNT || discountPct <= 3) {
          return {
            cart: state.cart.map((item) =>
              item.id === productId
                ? { ...item, price: requestedPrice, originalPrice: item.originalPrice ?? originalPrice }
                : item,
            ),
            priceRequests: state.priceRequests.map((req) =>
              req.id === requestId
                ? { ...req, status: 'accepted' as const, respondedAt: new Date() }
                : req,
            ),
          };
        }

        // 3-20% off → counter-offer (midpoint between requested and current)
        if (discountPct <= 20) {
          const counterPrice = Math.round((requestedPrice + currentPrice) / 2);
          return {
            priceRequests: state.priceRequests.map((req) =>
              req.id === requestId
                ? {
                    ...req,
                    status: 'counter-offer' as const,
                    counterOfferPrice: Math.max(counterPrice, requestedPrice + 1),
                    respondedAt: new Date(),
                  }
                : req,
            ),
          };
        }

        // >20% off → reject
        return {
          priceRequests: state.priceRequests.map((req) =>
            req.id === requestId
              ? { ...req, status: 'rejected' as const, respondedAt: new Date() }
              : req,
          ),
        };
      });
    }, 2000);
  },

  respondToPriceRequest: (requestId, status, counterOfferPrice) =>
    set((state) => ({
      priceRequests: state.priceRequests.map((req) =>
        req.id === requestId
          ? {
              ...req,
              status,
              counterOfferPrice,
              respondedAt: new Date(),
            }
          : req
      ),
    })),

  applyAcceptedOffer: (requestId) =>
    set((state) => {
      const request = state.priceRequests.find((item) => item.id === requestId);

      if (!request) {
        return state;
      }

      const finalPrice = request.counterOfferPrice ?? request.requestedPrice;

      return {
        cart: state.cart.map((item) =>
          item.id === request.productId
            ? {
                ...item,
                price: finalPrice,
                originalPrice: item.originalPrice ?? request.originalPrice,
              }
            : item,
        ),
        priceRequests: state.priceRequests.map((item) =>
          item.id === requestId
            ? {
                ...item,
                status: 'accepted',
                requestedPrice: finalPrice,
                respondedAt: new Date(),
              }
            : item,
        ),
      };
    }),

  removePriceRequest: (requestId) =>
    set((state) => {
      const request = state.priceRequests.find((req) => req.id === requestId);
      // If the request was accepted, revert the cart item price to originalPrice
      const updatedCart = request?.status === 'accepted'
        ? state.cart.map((item) =>
            item.id === request.cartItemId && item.originalPrice
              ? { ...item, price: item.originalPrice }
              : item
          )
        : state.cart;
      return {
        cart: updatedCart,
        priceRequests: state.priceRequests.filter((req) => req.id !== requestId),
      };
    }),

  getPriceRequestsByCartItem: (productId) => {
    return [...get().priceRequests]
      .reverse()
      .find((request) => request.cartItemId === productId);
  },

  addToWishlist: (productId) =>
    set((state) => ({
      wishlist: state.wishlist.includes(productId) ? state.wishlist : [...state.wishlist, productId],
    })),

  removeFromWishlist: (productId) =>
    set((state) => ({
      wishlist: state.wishlist.filter((id) => id !== productId),
    })),

  isInWishlist: (productId) => {
    return get().wishlist.includes(productId);
  },

  addRecentlyViewed: (productId) =>
    set((state) => {
      const filtered = state.recentlyViewed.filter((id) => id !== productId);
      return {
        recentlyViewed: [productId, ...filtered].slice(0, 12),
      };
    }),

  applyCoupon: (code, discountAmount) =>
    set({
      couponCode: code,
      discount: discountAmount,
    }),

  removeCoupon: () =>
    set({
      couponCode: null,
      discount: 0,
    }),

  setOrderNotes: (notes) =>
    set({
      orderNotes: notes,
    }),

  setReturnUrl: (url) =>
    set({
      returnUrl: url,
    }),
}),
    {
      name: 'karixpress-store',
      partialize: (state) => ({
        cart: state.cart,
        location: state.location,
        locationDetails: state.locationDetails,
        user: state.user,
        addresses: state.addresses,
        orders: state.orders,
        selectedAddress: state.selectedAddress,
        priceRequests: state.priceRequests,
        wishlist: state.wishlist,
        recentlyViewed: state.recentlyViewed,
      }),
    },
  ),
);
