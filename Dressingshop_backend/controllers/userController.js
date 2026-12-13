import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Product } from "../models/Product.js";
import { isObjectId } from "../utils/catalog.js";

const MAX_CART_QTY = 10;
const MAX_ADDRESSES = 10;

const clean = (value, max = 200) => String(value ?? "").trim().slice(0, max);

const readAddress = (body = {}) => ({
  name: clean(body.name, 80),
  address: clean(body.address, 300),
  city: clean(body.city, 80),
  state: clean(body.state, 80),
  pincode: clean(body.pincode, 10),
  phone: clean(body.phone, 20),
});

const addressError = (address) => {
  if (Object.values(address).some((value) => !value)) return "All address fields are required";
  if (!/^\d{6}$/.test(address.pincode)) return "Pincode must be 6 digits";
  if (address.phone.replace(/\D/g, "").length < 10) return "Please enter a valid phone number";
  return null;
};

const findUser = async (req, res, projection) => {
  const user = await User.findById(req.user.id).select(projection);
  if (!user) res.status(401).json({ error: "User account not found" });
  return user;
};

/* ---------------------------------- Addresses --------------------------------- */

export const getAddresses = async (req, res, next) => {
  try {
    const user = await findUser(req, res, "addresses");
    if (!user) return;
    return res.json({ addresses: user.addresses });
  } catch (error) {
    return next(error);
  }
};

export const addAddress = async (req, res, next) => {
  try {
    const user = await findUser(req, res, "addresses");
    if (!user) return;

    const address = readAddress(req.body);
    const error = addressError(address);
    if (error) return res.status(400).json({ error });
    if (user.addresses.length >= MAX_ADDRESSES) return res.status(400).json({ error: "You can save up to 10 addresses" });

    const makeDefault = Boolean(req.body?.isDefault) || user.addresses.length === 0;
    if (makeDefault) user.addresses.forEach((entry) => (entry.isDefault = false));
    user.addresses.push({ ...address, id: new mongoose.Types.ObjectId(), isDefault: makeDefault });
    await user.save();

    return res.status(201).json({ message: "Address added successfully", addresses: user.addresses });
  } catch (error) {
    return next(error);
  }
};

export const updateAddress = async (req, res, next) => {
  try {
    const user = await findUser(req, res, "addresses");
    if (!user) return;

    const existing = user.addresses.id(req.params.addressId);
    if (!existing) return res.status(404).json({ error: "Address not found" });

    const merged = { ...readAddress({ ...existing.toObject(), ...req.body }) };
    const error = addressError(merged);
    if (error) return res.status(400).json({ error });

    Object.assign(existing, merged);
    if (req.body?.isDefault) {
      user.addresses.forEach((entry) => (entry.isDefault = false));
      existing.isDefault = true;
    }
    await user.save();

    return res.json({ message: "Address updated successfully", addresses: user.addresses });
  } catch (error) {
    return next(error);
  }
};

export const deleteAddress = async (req, res, next) => {
  try {
    const user = await findUser(req, res, "addresses");
    if (!user) return;

    const existing = user.addresses.id(req.params.addressId);
    if (!existing) return res.status(404).json({ error: "Address not found" });

    const wasDefault = existing.isDefault;
    existing.deleteOne();
    if (wasDefault && user.addresses.length) user.addresses[0].isDefault = true;
    await user.save();

    return res.json({ message: "Address deleted successfully", addresses: user.addresses });
  } catch (error) {
    return next(error);
  }
};

/* ---------------------------------- Wishlist ---------------------------------- */

const populatedWishlist = async (userId) => {
  const user = await User.findById(userId).select("wishlist").populate("wishlist").lean();
  return (user?.wishlist || []).filter(Boolean);
};

export const getWishlist = async (req, res, next) => {
  try {
    return res.json({ wishlist: await populatedWishlist(req.user.id) });
  } catch (error) {
    return next(error);
  }
};

export const addToWishlist = async (req, res, next) => {
  try {
    const productId = String(req.body?.productId || "");
    if (!isObjectId(productId) || !(await Product.exists({ _id: productId }))) {
      return res.status(404).json({ error: "Product not found" });
    }
    await User.updateOne({ _id: req.user.id }, { $addToSet: { wishlist: productId } });
    return res.json({ message: "Added to wishlist", wishlist: await populatedWishlist(req.user.id) });
  } catch (error) {
    return next(error);
  }
};

export const removeFromWishlist = async (req, res, next) => {
  try {
    const productId = String(req.params.productId || "");
    if (!isObjectId(productId)) return res.status(400).json({ error: "Invalid product id" });
    await User.updateOne({ _id: req.user.id }, { $pull: { wishlist: productId } });
    return res.json({ message: "Removed from wishlist", wishlist: await populatedWishlist(req.user.id) });
  } catch (error) {
    return next(error);
  }
};

/* --------------------------------- Preferences -------------------------------- */

export const updatePreferences = async (req, res, next) => {
  try {
    const updates = {};
    for (const key of ["emailNotifications", "smsNotifications", "pushNotifications"]) {
      if (typeof req.body?.[key] === "boolean") updates[`preferences.${key}`] = req.body[key];
    }
    const user = await User.findByIdAndUpdate(req.user.id, { $set: updates }, { new: true }).select("preferences");
    if (!user) return res.status(401).json({ error: "User account not found" });
    return res.json({ message: "Preferences updated successfully", preferences: user.preferences });
  } catch (error) {
    return next(error);
  }
};

/* ------------------------------------ Cart ------------------------------------ */

/** Keeps saved bags in step with the catalogue: current price/name/image, and drops removed products. */
const syncCart = async (user) => {
  const cart = user.cart || [];
  if (!cart.length) return cart;
  const ids = [...new Set(cart.map((item) => item.productKey).filter(isObjectId))];
  const products = await Product.find({ _id: { $in: ids } }).select("name image category color price originalPrice").lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));

  let changed = false;
  const next = [];
  for (const item of cart) {
    const product = byId.get(String(item.productKey));
    if (!product) {
      changed = true;
      continue;
    }
    const fresh = {
      name: product.name,
      image: product.image,
      category: product.category,
      color: product.color,
      price: product.price,
      originalPrice: product.originalPrice,
    };
    if (Object.entries(fresh).some(([key, value]) => item[key] !== value)) {
      Object.assign(item, fresh);
      changed = true;
    }
    next.push(item);
  }
  if (changed) {
    user.cart = next;
    await user.save();
  }
  return user.cart;
};

export const getCart = async (req, res, next) => {
  try {
    const user = await findUser(req, res, "cart");
    if (!user) return;
    return res.json({ items: await syncCart(user) });
  } catch (error) {
    return next(error);
  }
};

export const addToCart = async (req, res, next) => {
  try {
    const productKey = String(req.body?.productKey || "");
    const quantity = Number(req.body?.quantity ?? 1);

    if (!isObjectId(productKey)) return res.status(404).json({ error: "Product not found" });
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CART_QTY) {
      return res.status(400).json({ error: `Quantity must be between 1 and ${MAX_CART_QTY}` });
    }

    // Name, image and price come from the catalog, not the request.
    const product = await Product.findById(productKey).lean();
    if (!product) return res.status(404).json({ error: "Product not found" });
    if (typeof product.stock === "number" && product.stock <= 0) {
      return res.status(409).json({ error: "This product is out of stock" });
    }

    const sizes = Array.isArray(product.size) ? product.size : [];
    const selectedSize = sizes.includes(req.body?.selectedSize) ? req.body.selectedSize : sizes[0] || "Free Size";

    const user = await findUser(req, res, "cart");
    if (!user) return;

    const existing = user.cart.find((item) => item.productKey === productKey && item.selectedSize === selectedSize);
    if (existing) {
      existing.quantity = Math.min(MAX_CART_QTY, existing.quantity + quantity);
      existing.price = product.price;
      existing.originalPrice = product.originalPrice;
    } else {
      user.cart.push({
        productKey,
        name: product.name,
        image: product.image,
        category: product.category,
        color: product.color,
        price: product.price,
        originalPrice: product.originalPrice,
        selectedSize,
        quantity,
      });
    }

    await user.save();
    return res.status(201).json({ message: "Added to cart successfully", items: user.cart });
  } catch (error) {
    return next(error);
  }
};

export const updateCartItem = async (req, res, next) => {
  try {
    const user = await findUser(req, res, "cart");
    if (!user) return;

    const item = user.cart.id(req.params.itemId);
    if (!item) return res.status(404).json({ error: "Cart item not found" });

    const quantity = Number(req.body?.quantity);
    if (req.body?.quantity !== undefined) {
      if (!Number.isInteger(quantity)) return res.status(400).json({ error: "Invalid quantity" });
      if (quantity <= 0) item.deleteOne();
      else item.quantity = Math.min(MAX_CART_QTY, quantity);
    }

    await user.save();
    return res.json({ message: "Cart updated successfully", items: user.cart });
  } catch (error) {
    return next(error);
  }
};

export const removeFromCart = async (req, res, next) => {
  try {
    const user = await findUser(req, res, "cart");
    if (!user) return;

    const item = user.cart.id(req.params.itemId);
    if (!item) return res.status(404).json({ error: "Cart item not found" });

    item.deleteOne();
    await user.save();
    return res.json({ message: "Removed from cart successfully", items: user.cart });
  } catch (error) {
    return next(error);
  }
};

export const clearCart = async (req, res, next) => {
  try {
    await User.updateOne({ _id: req.user.id }, { $set: { cart: [] } });
    return res.json({ message: "Cart cleared successfully", items: [] });
  } catch (error) {
    return next(error);
  }
};
