import { Product } from "../models/Product.js";
import mongoose from "mongoose";

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Ratings and review counts are derived from customer reviews, so they are not editable here.
const EDITABLE_FIELDS = ["name", "price", "originalPrice", "image", "category", "occasion", "color", "size", "description", "badge", "isNew", "stock", "sku"];

const saveErrorResponse = (res, error, fallback) => {
  if (error?.name === "ValidationError" || error?.name === "CastError") {
    return res.status(400).json({ error: "Please check the product details: name, price, image, category, occasion and colour are required." });
  }
  if (error?.code === 11000) return res.status(409).json({ error: "Another product already uses this SKU." });
  console.error(error);
  return res.status(500).json({ error: fallback });
};

const normalizeLabel = (value) => {
  if (value === undefined || value === null) return value;
  const text = String(value).trim();
  if (!text) return text;
  return text
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
};

export const getAllProducts = async (req, res) => {
  try {
    const { category, occasion, color, minPrice, maxPrice, search, sort } = req.query;
    const filters = {};

    if (category) filters.category = String(category);
    if (occasion) filters.occasion = String(occasion);
    if (color) filters.color = String(color);

    if (minPrice || maxPrice) {
      filters.price = {};
      if (minPrice) filters.price.$gte = Number(minPrice);
      if (maxPrice) filters.price.$lte = Number(maxPrice);
    }

    if (search) {
      const pattern = { $regex: escapeRegex(String(search).slice(0, 80)), $options: "i" };
      filters.$or = [{ name: pattern }, { category: pattern }, { color: pattern }, { occasion: pattern }];
    }

    let query = Product.find(filters);

    // Sorting
    if (sort === "price-low") {
      query = query.sort({ price: 1 });
    } else if (sort === "price-high") {
      query = query.sort({ price: -1 });
    } else if (sort === "rating") {
      query = query.sort({ rating: -1 });
    } else if (sort === "newest") {
      query = query.sort({ createdAt: -1 });
    } else {
      query = query.sort({ reviews: -1 }); // Default: popularity
    }

    const products = await query.lean().exec();

    res.json({
      count: products.length,
      products,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch products" });
  }
};

export const getProductById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid product id" });
    }

    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    res.json({
      product,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch product" });
  }
};

export const createProduct = async (req, res) => {
  try {
    const { name, price, originalPrice, image, category, occasion, color, size, description, badge, isNew, sku, stock } = req.body || {};

    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ error: "Price must be greater than zero." });
    }
    const numericOriginal = Number(originalPrice);
    const numericStock = Number(stock);

    const product = new Product({
      name: String(name || "").trim(),
      price: numericPrice,
      originalPrice: Number.isFinite(numericOriginal) && numericOriginal >= numericPrice ? numericOriginal : numericPrice,
      image: String(image || "").trim(),
      category: normalizeLabel(category),
      occasion: normalizeLabel(occasion),
      color: normalizeLabel(color),
      size: (Array.isArray(size) ? size : [size]).map((item) => String(item ?? "").trim()).filter(Boolean),
      description: description ? String(description).trim() : undefined,
      badge: badge ? String(badge).trim() : undefined,
      isNew: Boolean(isNew),
      sku: sku ? String(sku).trim() : `SKU-${Date.now()}`,
      stock: Number.isFinite(numericStock) && numericStock >= 0 ? Math.floor(numericStock) : 100,
    });

    await product.save();

    return res.status(201).json({ message: "Product created successfully", product });
  } catch (error) {
    return saveErrorResponse(res, error, "Failed to create product");
  }
};

export const updateProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid product id" });
    }

    const input = req.body || {};
    const payload = Object.fromEntries(Object.entries(input).filter(([key]) => EDITABLE_FIELDS.includes(key)));
    if (input.name !== undefined) payload.name = String(input.name).trim();
    if (input.image !== undefined) payload.image = String(input.image).trim();
    if (input.category !== undefined) payload.category = normalizeLabel(input.category);
    if (input.occasion !== undefined) payload.occasion = normalizeLabel(input.occasion);
    if (input.color !== undefined) payload.color = normalizeLabel(input.color);
    if (input.size !== undefined) {
      payload.size = (Array.isArray(input.size) ? input.size : [input.size]).map((item) => String(item ?? "").trim()).filter(Boolean);
    }
    if (input.description !== undefined) payload.description = String(input.description).trim();
    if (input.badge !== undefined) payload.badge = input.badge ? String(input.badge).trim() : "";
    if (input.sku !== undefined && !String(input.sku).trim()) delete payload.sku;
    if (input.isNew !== undefined) payload.isNew = Boolean(input.isNew);
    if (payload.price !== undefined && !(Number(payload.price) > 0)) {
      return res.status(400).json({ error: "Price must be greater than zero." });
    }

    const product = await Product.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ error: "Product not found" });

    return res.json({ message: "Product updated successfully", product });
  } catch (error) {
    return saveErrorResponse(res, error, "Failed to update product");
  }
};

export const deleteProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid product id" });
    }

    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    res.json({
      message: "Product deleted successfully",
      product,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete product" });
  }
};

export const addProductReview = async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const numericRating = Number(rating);

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid product id" });
    }

    if (!comment || !String(comment).trim()) {
      return res.status(400).json({ error: "Review comment is required" });
    }

    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: "Rating must be between 1 and 5" });
    }

    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    const reviewerId = req.user?.id;
    const reviewerName = [req.user?.firstName, req.user?.lastName].filter(Boolean).join(" ").trim() || "Customer";

    if (!reviewerId) {
      return res.status(401).json({ error: "Access token required" });
    }

    const existing = product.reviewEntries?.find((entry) => entry.user?.toString() === reviewerId);
    if (existing) {
      return res.status(400).json({ error: "You have already reviewed this product" });
    }

    const reviewEntry = {
      user: reviewerId,
      name: reviewerName,
      rating: numericRating,
      comment: String(comment).trim(),
    };

    product.reviewEntries = product.reviewEntries || [];
    product.reviewEntries.unshift(reviewEntry);

    const previousCount = Number(product.reviews || 0);
    const previousRating = Number(product.rating || 0);
    const nextCount = previousCount + 1;
    const totalScore = previousRating * previousCount + numericRating;

    product.reviews = nextCount;
    product.rating = Number((totalScore / nextCount).toFixed(1));

    await product.save();

    res.status(201).json({
      message: "Review added successfully",
      product,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to add review" });
  }
};
