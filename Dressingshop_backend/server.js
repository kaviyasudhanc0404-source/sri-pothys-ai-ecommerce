import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { connectDB, isDbReady } from "./config/database.js";
import { getAllowedOrigins, isOriginAllowed, validateEnv } from "./config/env.js";
import { errorHandler } from "./middleware/auth.js";
import { rateLimit, requireDatabase, securityHeaders } from "./middleware/security.js";
import { isGroqConfigured } from "./utils/groq.js";
import { refreshSeedImages } from "./utils/catalogImages.js";

import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import chatbotRoutes from "./routes/chatbotRoutes.js";
import stylistRoutes from "./routes/stylistRoutes.js";
import newsletterRoutes from "./routes/newsletterRoutes.js";

validateEnv();

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const allowedOrigins = getAllowedOrigins();

app.disable("x-powered-by");
app.set("trust proxy", 1);

// CORS must run first so every response (including errors and 503s) carries the headers.
app.use(
  cors({
    origin: (origin, callback) => {
      // No Origin header = same-origin, curl, health checks.
      if (!origin || isOriginAllowed(origin, allowedOrigins)) return callback(null, true);
      console.warn(`CORS: rejected origin ${origin}. Add it to CORS_ORIGIN if it is yours.`);
      return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  })
);
app.use(securityHeaders);
app.use(express.json({ limit: "8mb" }));

app.get(["/", "/api", "/api/health"], (req, res) => {
  res.json({
    status: isDbReady() ? "OK" : "STARTING",
    database: isDbReady() ? "connected" : "connecting",
    ai: isGroqConfigured() ? "configured" : "not-configured",
  });
});

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, message: "Too many sign-in attempts. Please wait a few minutes." });
const aiLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, message: "Too many AI requests. Please wait a minute." });

app.use("/api", requireDatabase);
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/chatbot", aiLimiter, chatbotRoutes);
app.use("/api/ai", aiLimiter, stylistRoutes);
app.use("/api/newsletter", newsletterRoutes);

app.use((req, res) => res.status(404).json({ error: "Route not found" }));
app.use(errorHandler);

// Open the port first so Render's health check passes even while MongoDB is still connecting.
const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} (${process.env.NODE_ENV || "development"})`);
  console.log(`Allowed CORS origins: ${allowedOrigins.join(", ")} + Vercel previews`);
});

connectDB({ retry: true })
  .then(refreshSeedImages)
  .catch((error) => console.error("MongoDB connection aborted:", error));

mongoose.connection.on("disconnected", () => console.warn("MongoDB disconnected; the driver will reconnect."));

const shutdown = (signal) => {
  console.log(`${signal} received, shutting down`);
  server.close(() => mongoose.disconnect().finally(() => process.exit(0)));
  setTimeout(() => process.exit(0), 10000).unref();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
