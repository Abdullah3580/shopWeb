"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { CartItem } from "./types";

type CartContextType = {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (productId: string, variantId?: string | null) => void;
  updateQuantity: (
    productId: string,
    quantity: number,
    variantId?: string | null
  ) => void;
  clearCart: () => void;
  subtotal: number;
  totalCount: number;
};

const CartContext = createContext<CartContextType | null>(null);

const STORAGE_KEY = "bd_marketplace_cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);

      if (raw) {
        setItems(JSON.parse(raw));
      }
    } catch (e) {
      console.error("Failed to load cart", e);
    }

    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, loaded]);

  function isSameItem(a: CartItem, b: CartItem) {
    return (
      a.product_id === b.product_id &&
      (a.variant_id ?? null) === (b.variant_id ?? null)
    );
  }

  function addItem(newItem: CartItem) {
    setItems((prev) => {
      const existing = prev.find((item) => isSameItem(item, newItem));

      if (existing) {
        return prev.map((item) =>
          isSameItem(item, newItem)
            ? {
                ...item,
                quantity: item.quantity + newItem.quantity,
              }
            : item
        );
      }

      return [...prev, newItem];
    });
  }

  function removeItem(productId: string, variantId: string | null = null) {
    setItems((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product_id === productId &&
            (item.variant_id ?? null) === variantId
          )
      )
    );
  }

  function updateQuantity(
    productId: string,
    quantity: number,
    variantId: string | null = null
  ) {
    if (quantity <= 0) {
      removeItem(productId, variantId);
      return;
    }

    setItems((prev) =>
      prev.map((item) =>
        item.product_id === productId &&
        (item.variant_id ?? null) === variantId
          ? { ...item, quantity }
          : item
      )
    );
  }

  function clearCart() {
    setItems([]);
  }

  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const totalCount = items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        subtotal,
        totalCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);

  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }

  return ctx;
}