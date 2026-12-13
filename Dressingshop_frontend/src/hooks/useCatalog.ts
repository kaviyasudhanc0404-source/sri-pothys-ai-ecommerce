import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchProduct, fetchProducts } from "@/services/catalog";
import type { Product } from "@/types";

export const PRODUCTS_KEY = ["products"] as const;

export const useProducts = () =>
  useQuery({
    queryKey: PRODUCTS_KEY,
    queryFn: fetchProducts,
    staleTime: 5 * 60 * 1000,
  });

/** Single product; shows the cached list entry instantly while the full record (with reviews) loads. */
export const useProduct = (id?: string) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["product", id],
    queryFn: () => fetchProduct(id as string),
    enabled: Boolean(id && /^[a-f\d]{24}$/i.test(id)),
    staleTime: 60 * 1000,
    placeholderData: () => queryClient.getQueryData<Product[]>(PRODUCTS_KEY)?.find((product) => product.id === id),
  });
};
