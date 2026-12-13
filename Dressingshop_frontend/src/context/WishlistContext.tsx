import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/services/api";
import { normalizeProduct, type ApiProduct } from "@/services/catalog";
import type { Product } from "@/types";

interface WishlistContextType {
  items: Product[];
  isLoading: boolean;
  isInWishlist: (productId: string) => boolean;
  /** Returns true when the product is now saved. Throws if the user is signed out. */
  toggleWishlist: (product: Product) => Promise<boolean>;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export const WishlistProvider = ({ children }: { children: ReactNode }) => {
  const { token } = useAuth();
  const [items, setItems] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const apply = (data?: { wishlist?: ApiProduct[] }) => setItems((data?.wishlist ?? []).map(normalizeProduct));

  useEffect(() => {
    if (!token) {
      setItems([]);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    apiRequest<{ wishlist: ApiProduct[] }>("/users/wishlist", { token })
      .then((data) => !cancelled && apply(data))
      .catch(() => !cancelled && setItems([]))
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const ids = useMemo(() => new Set(items.map((item) => item.id)), [items]);
  const isInWishlist = useCallback((productId: string) => ids.has(productId), [ids]);

  const toggleWishlist = useCallback(
    async (product: Product) => {
      if (!token) throw new Error("Please sign in to save favourites.");
      const saved = ids.has(product.id);
      const previous = items;
      // Optimistic update so the heart responds instantly.
      setItems((current) => (saved ? current.filter((item) => item.id !== product.id) : [...current, product]));
      try {
        const data = saved
          ? await apiRequest<{ wishlist: ApiProduct[] }>(`/users/wishlist/${product.id}`, { method: "DELETE", token })
          : await apiRequest<{ wishlist: ApiProduct[] }>("/users/wishlist", { method: "POST", token, body: { productId: product.id } });
        apply(data);
        return !saved;
      } catch (error) {
        setItems(previous);
        throw error;
      }
    },
    [ids, items, token]
  );

  const value = useMemo(() => ({ items, isLoading, isInWishlist, toggleWishlist }), [items, isLoading, isInWishlist, toggleWishlist]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) throw new Error("useWishlist must be used within WishlistProvider");
  return context;
};
