import type { Audience, Product, ReviewEntry } from "@/types";
import { apiRequest } from "@/services/api";

export type ApiProduct = {
  _id?: string;
  id?: string;
  name: string;
  price: number;
  originalPrice?: number;
  image?: string;
  category: string;
  occasion: string;
  color: string;
  size?: string[];
  rating?: number;
  reviews?: number;
  reviewEntries?: Array<{ _id?: string; user?: string; name?: string; rating?: number; comment?: string; createdAt?: string }>;
  description?: string;
  badge?: string | null;
  isNew?: boolean;
  stock?: number;
  sku?: string;
};

export const PLACEHOLDER_IMAGE = "/placeholder.svg";

/** Mirrors the server's audienceOf() so filters and the AI Stylist agree. */
export const audienceOf = (category = "", name = ""): Audience => {
  const text = `${category} ${name}`.toLowerCase();
  if (/\bkid|child|girl'?s|boy'?s|princess/.test(text)) return "kids";
  if (/\bmen\b|men's|mens|sherwani|kurta set|veshti|dhoti|shirt|t-shirt|chino|cargo|jogger|track pant/.test(text) && !/women/.test(text)) return "men";
  if (/saree|lehenga|suit|women|kurti|dress|skirt|top|jumpsuit|palazzo|anarkali|blouse/.test(text)) return "women";
  return "any";
};

const resolveImage = (image?: string) => {
  const value = String(image || "").trim();
  if (!value || /^blob:|encrypted-tbn|googleusercontent|[?&]tbm=isch/i.test(value)) return PLACEHOLDER_IMAGE;
  return value;
};

const normalizeReview = (entry: NonNullable<ApiProduct["reviewEntries"]>[number], index: number): ReviewEntry => ({
  id: entry._id || `${entry.user || "review"}-${index}`,
  userId: entry.user ? String(entry.user) : undefined,
  name: entry.name || "Customer",
  rating: Number(entry.rating ?? 0),
  comment: entry.comment || "",
  createdAt: entry.createdAt,
});

export const normalizeProduct = (product: ApiProduct): Product => {
  const price = Number(product.price) || 0;
  return {
    id: String(product._id || product.id),
    name: product.name,
    price,
    originalPrice: Math.max(price, Number(product.originalPrice) || price),
    image: resolveImage(product.image),
    category: product.category,
    occasion: product.occasion,
    color: product.color,
    size: Array.isArray(product.size) && product.size.length ? product.size : ["Free Size"],
    rating: Number(product.rating ?? 0),
    reviews: Number(product.reviews ?? 0),
    reviewEntries: (product.reviewEntries || []).map(normalizeReview),
    description: product.description || "",
    badge: product.badge || undefined,
    isNew: Boolean(product.isNew),
    stock: typeof product.stock === "number" ? product.stock : undefined,
    sku: product.sku,
    audience: audienceOf(product.category, product.name),
  };
};

/** New arrivals the store is featuring: tagged "Trending" in the catalogue. */
export const isTrending = (product: Pick<Product, "badge">) => product.badge === "Trending";

export const isInStock = (product: Pick<Product, "stock">) => product.stock === undefined || product.stock > 0;

export const fetchProducts = async (): Promise<Product[]> => {
  const data = await apiRequest<{ products: ApiProduct[] }>("/products");
  return (data?.products ?? []).map(normalizeProduct);
};

export const fetchProduct = async (id: string): Promise<Product> => {
  const data = await apiRequest<{ product: ApiProduct }>(`/products/${encodeURIComponent(id)}`);
  return normalizeProduct(data.product);
};

export const submitReview = async (productId: string, payload: { rating: number; comment: string }, token: string) => {
  const data = await apiRequest<{ product: ApiProduct }>(`/products/${productId}/reviews`, { method: "POST", token, body: payload });
  return normalizeProduct(data.product);
};

export const AUDIENCE_LABELS: Record<Audience, string> = { women: "Women", men: "Men", kids: "Kids", any: "Everyone" };
export const OCCASIONS = ["Wedding", "Festival", "Party", "Casual", "Formal"] as const;
