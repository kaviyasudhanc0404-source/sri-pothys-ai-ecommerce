import mongoose from "mongoose";
import { Product } from "../models/Product.js";

export const isObjectId = (value) => typeof value === "string" && mongoose.Types.ObjectId.isValid(value) && /^[a-f\d]{24}$/i.test(value);

export const OCCASIONS = ["Wedding", "Festival", "Party", "Casual", "Formal"];
export const AUDIENCES = ["women", "men", "kids", "any"];

/** Who a product is for, derived from its category/name (the schema has no explicit field). */
export const audienceOf = (product) => {
  const text = `${product.category || ""} ${product.name || ""}`.toLowerCase();
  if (/\bkid|child|girl'?s|boy'?s|princess/.test(text)) return "kids";
  if (/\bmen\b|men's|mens|sherwani|kurta set|veshti|dhoti|shirt|t-shirt|chino|cargo|jogger|track pant/.test(text) && !/women/.test(text)) return "men";
  if (/saree|lehenga|suit|women|kurti|dress|skirt|top|jumpsuit|palazzo|anarkali|blouse/.test(text)) return "women";
  return "any";
};

const COLOR_FAMILIES = [
  ["maroon", /maroon|wine|burgundy|oxblood/],
  ["red", /red|crimson|scarlet|ruby/],
  ["pink", /pink|rose|magenta|fuchsia|blush/],
  ["orange", /orange|saffron|rust|coral|peach/],
  ["gold", /gold|mustard|yellow|turmeric/],
  ["green", /green|olive|emerald|mint|teal|bottle/],
  ["blue", /blue|navy|indigo|teal|azure|sky/],
  ["purple", /purple|violet|lavender|plum|mauve/],
  ["beige", /beige|cream|ivory|khaki|tan|sand|off.?white|champagne/],
  ["brown", /brown|chocolate|coffee/],
  ["black", /black|charcoal/],
  ["white", /white/],
  ["grey", /gr[ae]y|silver/],
  ["multi", /multi|print|floral/],
];

export const colorFamily = (color) => {
  const text = String(color || "").toLowerCase();
  for (const [family, pattern] of COLOR_FAMILIES) if (pattern.test(text)) return family;
  return text.trim() || "multi";
};

export const loadCatalog = () =>
  Product.find({})
    .select("name price originalPrice image category occasion color size rating reviews badge isNew stock description sku")
    .sort({ reviews: -1 })
    .lean();

const pick = (value, allowed, fallback) => {
  const match = allowed.find((item) => item.toLowerCase() === String(value || "").trim().toLowerCase());
  return match || fallback;
};

/**
 * Scores every product against an analysis + shopper preferences.
 * Returns [{ product, score, reasons[] }] sorted best-first, with hard mismatches removed.
 */
export const rankProducts = (catalog, { audience = "any", occasion, colors = [], detectedColors = [], categories = [], budget }) => {
  const wantedColors = new Set(colors.map(colorFamily));
  const seenColors = new Set(detectedColors.map(colorFamily));
  const wantedCategories = new Set(categories.map((item) => String(item).toLowerCase()));

  return catalog
    .map((product) => {
      const reasons = [];
      let score = 0;
      const productAudience = audienceOf(product);
      const family = colorFamily(product.color);

      if (audience !== "any") {
        if (productAudience === audience) score += 30;
        else if (productAudience !== "any") return null;
      }

      if (occasion && String(product.occasion).toLowerCase() === occasion.toLowerCase()) {
        score += 15;
        reasons.push(`Made for ${product.occasion.toLowerCase()} looks`);
      }
      if (wantedColors.has(family)) {
        score += 12;
        reasons.push(`${product.color} suits your palette`);
      } else if (seenColors.has(family)) {
        score += 5;
        reasons.push(`Echoes the ${product.color.toLowerCase()} in your photo`);
      }
      if (wantedCategories.has(String(product.category).toLowerCase())) score += 10;
      if (budget && product.price > budget) score -= 40;
      else if (budget) reasons.push("Within your budget");
      if (typeof product.stock === "number" && product.stock <= 0) score -= 50;

      score += Number(product.rating || 0) * 2 + (product.isNew ? 2 : 0);
      return { product, score, reasons };
    })
    .filter(Boolean)
    .sort((left, right) => right.score - left.score);
};

export const normalizeOccasion = (value, fallback = "Casual") => pick(value, OCCASIONS, fallback);
export const normalizeAudience = (value, fallback = "any") => pick(value, AUDIENCES, fallback);
