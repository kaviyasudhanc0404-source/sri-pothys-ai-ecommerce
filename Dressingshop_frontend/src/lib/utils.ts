import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export const formatPrice = (value: number) => rupees.format(Number.isFinite(value) ? value : 0);

export const discountPercent = (price: number, originalPrice: number) =>
  originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;

export const formatDate = (value?: string) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";

export const FREE_SHIPPING_THRESHOLD = 999;
export const SHIPPING_FEE = 99;
export const shippingFor = (subtotal: number) => (subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : SHIPPING_FEE);

/** Sets --x/--y on the element so `.spotlight` can draw a glow under the cursor. */
export const trackSpotlight = (event: React.MouseEvent<HTMLElement>) => {
  const rect = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--x", `${event.clientX - rect.left}px`);
  event.currentTarget.style.setProperty("--y", `${event.clientY - rect.top}px`);
};

const SWATCHES: Record<string, string> = {
  red: "#c0262d", maroon: "#6d1028", pink: "#ec6f9e", orange: "#e9792f", gold: "#d4a537", yellow: "#e8c33a",
  green: "#2f8a55", blue: "#2557b5", navy: "#1c2a5a", purple: "#7a3fb0", cream: "#efe4cc", beige: "#d9c4a1",
  khaki: "#b8a173", brown: "#7a4a2a", black: "#151515", white: "#f8f8f8", grey: "#9a9a9a", gray: "#9a9a9a",
  silver: "#c7c9cc", teal: "#1f8a8a", peach: "#f4b48f", multi: "conic-gradient(#e33,#fc3,#3c6,#39f,#c3f,#e33)",
};

/** CSS background for a colour name such as "Maroon" or "Royal Blue" (falls back to the last known word). */
export const colorSwatch = (name = "") => {
  const words = name.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  for (const word of [...words].reverse()) if (SWATCHES[word]) return SWATCHES[word];
  return "hsl(var(--muted-foreground))";
};
