import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/services/api";
import type { CartItem, Product } from "@/types";

interface CartApiItem {
  _id: string;
  productKey: string;
  name: string;
  image: string;
  category?: string;
  color?: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  selectedSize?: string;
}

interface CartContextType {
  items: CartItem[];
  totalItems: number;
  totalPrice: number;
  isLoading: boolean;
  addToCart: (product: Product, size?: string, quantity?: number) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const mapItem = (item: CartApiItem): CartItem => ({
  id: item._id,
  productKey: item.productKey,
  name: item.name,
  image: item.image,
  category: item.category || "",
  color: item.color || "",
  price: item.price,
  originalPrice: item.originalPrice || item.price,
  quantity: item.quantity,
  selectedSize: item.selectedSize || "Free Size",
});

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const { token } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const apply = (data?: { items?: CartApiItem[] }) => setItems((data?.items ?? []).map(mapItem));

  useEffect(() => {
    if (!token) {
      setItems([]);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    apiRequest<{ items: CartApiItem[] }>("/users/cart", { token })
      .then((data) => !cancelled && apply(data))
      .catch(() => !cancelled && setItems([]))
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const requireToken = useCallback(() => {
    if (!token) throw new Error("Please sign in to use your bag.");
    return token;
  }, [token]);

  const addToCart = useCallback(
    async (product: Product, size?: string, quantity = 1) => {
      const data = await apiRequest<{ items: CartApiItem[] }>("/users/cart", {
        method: "POST",
        token: requireToken(),
        body: { productKey: product.id, selectedSize: size || product.size[0], quantity },
      });
      apply(data);
    },
    [requireToken]
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      const previous = items;
      setItems((current) => current.map((item) => (item.id === itemId ? { ...item, quantity } : item)).filter((item) => item.quantity > 0));
      try {
        apply(await apiRequest<{ items: CartApiItem[] }>(`/users/cart/${itemId}`, { method: "PUT", token: requireToken(), body: { quantity } }));
      } catch (error) {
        setItems(previous);
        throw error;
      }
    },
    [items, requireToken]
  );

  const removeFromCart = useCallback(
    async (itemId: string) => {
      apply(await apiRequest<{ items: CartApiItem[] }>(`/users/cart/${itemId}`, { method: "DELETE", token: requireToken() }));
    },
    [requireToken]
  );

  const clearCart = useCallback(async () => {
    if (!token) return setItems([]);
    apply(await apiRequest<{ items: CartApiItem[] }>("/users/cart", { method: "DELETE", token }));
  }, [token]);

  const value = useMemo(
    () => ({
      items,
      isLoading,
      totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
      totalPrice: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
    }),
    [items, isLoading, addToCart, updateQuantity, removeFromCart, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
};
