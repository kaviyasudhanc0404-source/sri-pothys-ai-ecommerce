const PLACEHOLDER_VALUES = new Set([
  "replace-with-your-own-local-development-secret",
  "your_long_random_secret",
  "your_groq_api_key_here",
]);

// The deployed storefront is always allowed, so a missing CORS_ORIGIN on the host
// cannot take the whole site down. Extra origins come from CORS_ORIGIN.
const DEFAULT_ORIGINS = [
  "https://sri-pothys-silks-readymades.vercel.app",
  "http://localhost:5173",
  "http://localhost:8080",
  "http://localhost:4173",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:8080",
  "http://127.0.0.1:4173",
];

// Vercel preview deployments of this project, e.g. sri-pothys-silks-readymades-git-main-xyz.vercel.app
const DEFAULT_ORIGIN_PATTERNS = [/^https:\/\/sri-pothys-silks-readymades(-[a-z0-9-]+)?\.vercel\.app$/i];

const hasValue = (value) => typeof value === "string" && value.trim().length > 0;
const isPlaceholder = (value) => PLACEHOLDER_VALUES.has(String(value || "").trim());

/** "https://site.app/" and "https://site.app" must match, so origins are compared without a trailing slash. */
export const normalizeOrigin = (origin) => String(origin || "").trim().replace(/\/+$/, "").toLowerCase();

export const validateEnv = () => {
  const missing = [];

  if (!hasValue(process.env.MONGODB_URI)) missing.push("MONGODB_URI");
  if (!hasValue(process.env.JWT_SECRET) || isPlaceholder(process.env.JWT_SECRET)) missing.push("JWT_SECRET");

  if (missing.length) {
    console.error(`Missing or unsafe required environment variable(s): ${missing.join(", ")}`);
    process.exit(1);
  }

  if (!hasValue(process.env.GROQ_API_KEY) && !hasValue(process.env.API_KEY)) {
    console.warn("GROQ_API_KEY is not set: the chatbot and AI Stylist will use their offline fallbacks.");
  }
};

export const getAllowedOrigins = () => {
  const configured = String(process.env.CORS_ORIGIN || "")
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);

  return [...new Set([...DEFAULT_ORIGINS.map(normalizeOrigin), ...configured])];
};

export const isOriginAllowed = (origin, allowedOrigins) => {
  const normalized = normalizeOrigin(origin);
  return allowedOrigins.includes(normalized) || DEFAULT_ORIGIN_PATTERNS.some((pattern) => pattern.test(normalized));
};
