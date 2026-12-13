import jwt from "jsonwebtoken";

export const authenticateToken = (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

  if (!token) {
    return res.status(401).json({ error: "Access token required" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

export const authorizeAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  return next();
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: "Upload is too large. Please use a smaller image." });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON body." });
  }
  if (err?.name === "CastError") {
    return res.status(400).json({ error: "Invalid id." });
  }

  const status = Number(err?.status) || 500;
  if (status >= 500) console.error(err);

  return res.status(status).json({
    error: status >= 500 && process.env.NODE_ENV === "production" ? "Internal server error" : err?.message || "Internal server error",
  });
};
