import { isDbReady } from "../config/database.js";

export const securityHeaders = (req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  next();
};

/**
 * Small in-memory fixed-window rate limiter (one instance on Render, so memory is enough).
 * Keyed by client IP; requires app.set("trust proxy", 1) behind Render's proxy.
 */
export const rateLimit = ({ windowMs, max, message }) => {
  const hits = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || "unknown";
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      res.setHeader("Retry-After", Math.ceil((entry.resetAt - now) / 1000));
      return res.status(429).json({ error: message || "Too many requests. Please slow down and try again shortly." });
    }
    return next();
  };
};

/** While MongoDB is (re)connecting, answer quickly with 503 instead of hanging. */
export const requireDatabase = (req, res, next) => {
  if (isDbReady()) return next();
  res.setHeader("Retry-After", "5");
  return res.status(503).json({ error: "The store is starting up. Please try again in a few seconds." });
};
