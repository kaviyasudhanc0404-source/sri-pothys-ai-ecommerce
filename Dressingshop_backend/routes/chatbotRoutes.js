import express from "express";
import { groqChat, textModels } from "../utils/groq.js";
import { loadCatalog } from "../utils/catalog.js";

const router = express.Router();

const SYSTEM_PROMPT = `You are "Pothys AI", the shopping assistant of the Sri Pothys Silks & Readymades website.

Store facts (never contradict these):
- The shop was started in 2000.
- Address: 62, North St, Swamimalai, Kumbakonam, Alavandipuram, Tamil Nadu 612302.
- Phone: +91 88702 94044. Email: sripothysswamimalai2000@gmail.com.
- Free shipping on orders of Rs.999 and above (Rs.99 below that). 7-day returns. Genuine products.
- Payment is collected on delivery: cash, UPI or card.
- Website features: browse and filter the shop, product pages with sizes and reviews, cart, wishlist, checkout, order tracking and cancellation (before shipping), profile with saved addresses, and the AI Stylist page that reads an outfit photo and recommends products.

How to answer:
- Be warm, specific and brief: 2 to 4 sentences, or a short list when comparing products.
- Recommend real products from the catalog below by their exact name with price. Never invent products, discounts, branches or policies.
- For sizing, reason from the measurements given, say it is approximate, and ask one question if something essential is missing.
- Say "Vanakkam" only when the customer greets you.
- If the question is unrelated to shopping or the store, politely steer back.`;

const sanitizeMessages = (messages = []) =>
  (Array.isArray(messages) ? messages : [])
    .filter((message) => message && ["user", "assistant"].includes(message.role) && typeof message.content === "string")
    .slice(-12)
    .map((message) => ({ role: message.role, content: message.content.slice(0, 1000) }));

const catalogContext = (catalog) => {
  if (!catalog.length) return "";
  const lines = catalog
    .slice(0, 60)
    .map((product) => {
      const sizes = Array.isArray(product.size) && product.size.length ? ` | sizes ${product.size.join("/")}` : "";
      const stock = typeof product.stock === "number" && product.stock <= 0 ? " | out of stock" : "";
      return `- ${product.name}: Rs.${Number(product.price || 0).toLocaleString("en-IN")} | ${product.category} | ${product.occasion} | ${product.color}${sizes}${stock}`;
    })
    .join("\n");
  return `\n\nCurrent catalog:\n${lines}`;
};

/** Products the assistant named in its reply, so the UI can show them as cards. */
// Models often swap "-" for an en/em dash or drop punctuation, so compare on letters and digits only.
const comparable = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const mentionedProducts = (reply, catalog) => {
  const text = ` ${comparable(reply)} `;
  return catalog
    .map((product) => ({ product, index: text.indexOf(` ${comparable(product.name)} `) }))
    .filter((entry) => entry.index >= 0 && comparable(entry.product.name))
    .sort((left, right) => left.index - right.index)
    .slice(0, 3)
    .map((entry) => entry.product);
};

router.post("/message", async (req, res) => {
  const messages = sanitizeMessages(req.body?.messages);

  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return res.status(400).json({ error: "Send at least one customer message." });
  }

  try {
    const catalog = await loadCatalog();
    const { content } = await groqChat({
      models: textModels(),
      messages: [{ role: "system", content: SYSTEM_PROMPT + catalogContext(catalog) }, ...messages],
      maxTokens: 350,
      temperature: 0.5,
    });

    const isGreeting = /^(hi|hello|hey|hai|vanakkam|good (morning|evening|afternoon))\b/i.test(messages[messages.length - 1].content.trim());
    const reply = isGreeting ? content : content.replace(/^vanakkam[!,.:\-\s]*/i, "").trim() || content;

    return res.json({ reply, products: mentionedProducts(reply, catalog) });
  } catch (error) {
    const status = Number(error?.status) || 502;
    console.warn("Chatbot error:", error?.message);
    return res.status(status === 429 ? 429 : 503).json({ error: error?.message || "The assistant is unavailable right now." });
  }
});

export default router;
