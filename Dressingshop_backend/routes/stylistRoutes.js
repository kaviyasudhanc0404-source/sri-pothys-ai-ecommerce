import express from "express";
import { groqChat, isGroqConfigured, parseJsonObject, visionModels } from "../utils/groq.js";
import {
  OCCASIONS,
  colorFamily,
  isObjectId,
  loadCatalog,
  normalizeAudience,
  normalizeOccasion,
  rankProducts,
} from "../utils/catalog.js";

const router = express.Router();

const MAX_IMAGE_CHARS = 5_500_000; // ~4 MB of base64, Groq's inline image limit
const IMAGE_HEADER = /^data:image\/(jpeg|jpg|png|webp);base64,[a-z0-9+/]/i;
const MAX_RESULTS = 12;

const cleanList = (value, max = 6, maxLength = 40) =>
  (Array.isArray(value) ? value : [])
    .map((item) => String(item || "").trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, max);

const buildPrompt = (catalog, preferences) => {
  const catalogLines = catalog
    .slice(0, 80)
    .map((product) => `${product._id} | ${product.name} | ${product.category} | ${product.occasion} | ${product.color} | Rs.${product.price}`)
    .join("\n");

  const prefs = [
    preferences.audience !== "any" ? `Shopping for: ${preferences.audience}` : null,
    preferences.occasion ? `Occasion: ${preferences.occasion}` : null,
    preferences.budget ? `Budget per item: up to Rs.${preferences.budget}` : null,
    preferences.notes ? `Shopper note: ${preferences.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  return `You are the senior fashion stylist of Sri Pothys Silks & Readymades, an Indian ethnic and contemporary wear store.
Study the outfit in the photo (clothing, colours, styling and setting). Do not comment on the person's body, attractiveness, age or identity.
Then pick the best matching products from the store catalog below.

Shopper preferences (override what you see in the photo):
${prefs || "None given"}

Catalog (id | name | category | occasion | colour | price):
${catalogLines}

Reply with ONLY a JSON object of this shape:
{
  "isOutfitPhoto": true,
  "collection": "women" | "men" | "kids" | "any",
  "garments": ["what they are wearing, e.g. white cotton shirt", "..."],
  "style": "one or two words, e.g. classic ethnic",
  "occasion": one of ${JSON.stringify(OCCASIONS)},
  "detectedColors": ["colour names seen in the outfit"],
  "recommendedColors": ["4 colour names that would complement this look"],
  "summary": "one warm sentence describing their current style",
  "tips": ["3 short, specific styling tips"],
  "picks": [{ "id": "catalog id", "reason": "max 12 words, why it suits them" }]
}
Give 6 to 8 picks, best first, using only ids from the catalog. If the photo shows no person or outfit, set isOutfitPhoto to false and still suggest picks from the preferences.`;
};

const fallbackAnalysis = (palette, preferences) => {
  const detectedColors = cleanList(palette, 4).map(colorFamily);
  const occasion = preferences.occasion || (detectedColors.some((color) => ["gold", "maroon"].includes(color)) ? "Wedding" : "Casual");
  return {
    isOutfitPhoto: true,
    collection: preferences.audience,
    garments: [],
    style: "Your signature look",
    occasion,
    detectedColors,
    recommendedColors: ["maroon", "gold", "emerald", "ivory"],
    summary: "We matched products to the colours in your photo and the preferences you chose.",
    tips: [
      "Pair a rich silk with a contrasting zari border for festive days.",
      "Balance one bold colour with ivory or gold neutrals.",
      "Choose breathable cotton or linen for daytime and travel.",
    ],
  };
};

router.post("/stylist", async (req, res, next) => {
  try {
    const { image, palette, preferences: rawPreferences = {} } = req.body || {};

    if (typeof image !== "string" || !IMAGE_HEADER.test(image) || image.length > MAX_IMAGE_CHARS) {
      return res.status(400).json({ error: "Please upload a JPG, PNG or WEBP photo under 4 MB." });
    }

    const budget = Number(rawPreferences.budget);
    const preferences = {
      audience: normalizeAudience(rawPreferences.audience),
      occasion: rawPreferences.occasion ? normalizeOccasion(rawPreferences.occasion) : undefined,
      budget: Number.isFinite(budget) && budget > 0 ? Math.round(budget) : undefined,
      notes: String(rawPreferences.notes || "").trim().slice(0, 200),
    };

    const catalog = await loadCatalog();
    if (!catalog.length) {
      return res.status(503).json({ error: "The catalog is empty right now. Please try again later." });
    }

    let analysis = null;
    let aiPicks = [];
    let source = "ai";
    let notice;

    if (isGroqConfigured()) {
      try {
        const { content } = await groqChat({
          models: visionModels(),
          json: true,
          maxTokens: 900,
          temperature: 0.3,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: buildPrompt(catalog, preferences) },
                { type: "image_url", image_url: { url: image } },
              ],
            },
          ],
        });
        const parsed = parseJsonObject(content);
        if (!parsed) throw new Error("Stylist answer was not valid JSON");

        analysis = {
          isOutfitPhoto: parsed.isOutfitPhoto !== false,
          collection: preferences.audience !== "any" ? preferences.audience : normalizeAudience(parsed.collection),
          garments: cleanList(parsed.garments, 4, 60),
          style: String(parsed.style || "Signature style").slice(0, 40),
          occasion: preferences.occasion || normalizeOccasion(parsed.occasion),
          detectedColors: cleanList(parsed.detectedColors, 5),
          recommendedColors: cleanList(parsed.recommendedColors, 5),
          summary: String(parsed.summary || "").slice(0, 280),
          tips: cleanList(parsed.tips, 4, 160),
        };
        const validIds = new Set(catalog.map((product) => String(product._id)));
        aiPicks = (Array.isArray(parsed.picks) ? parsed.picks : [])
          .filter((entry) => isObjectId(String(entry?.id)) && validIds.has(String(entry.id)))
          .map((entry) => ({ id: String(entry.id), reason: String(entry.reason || "").slice(0, 120) }));
      } catch (error) {
        console.warn("AI stylist fell back to colour matching:", error.message);
        source = "fallback";
        notice = "Our AI stylist is busy, so these picks are based on your photo's colours and your preferences.";
      }
    } else {
      source = "fallback";
      notice = "AI styling is not configured, so these picks are based on your photo's colours and your preferences.";
    }

    if (!analysis) analysis = fallbackAnalysis(palette, preferences);

    const ranked = rankProducts(catalog, {
      audience: analysis.collection,
      occasion: analysis.occasion,
      colors: analysis.recommendedColors,
      detectedColors: analysis.detectedColors,
      categories: [],
      budget: preferences.budget,
    });

    const aiRank = new Map(aiPicks.map((entry, index) => [entry.id, { index, reason: entry.reason }]));
    const recommendations = ranked
      .map((entry) => {
        const aiEntry = aiRank.get(String(entry.product._id));
        return {
          product: entry.product,
          score: entry.score + (aiEntry ? 60 - aiEntry.index * 4 : 0),
          reason: aiEntry?.reason || entry.reasons[0] || "A versatile pick for your wardrobe",
          aiPick: Boolean(aiEntry),
        };
      })
      .sort((left, right) => right.score - left.score)
      .slice(0, MAX_RESULTS)
      .map(({ product, reason, aiPick }) => ({ product, reason, aiPick }));

    return res.json({ source, notice, analysis, recommendations });
  } catch (error) {
    return next(error);
  }
});

export default router;
