import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { User } from "../models/User.js";
import { isObjectId } from "../utils/catalog.js";

const FREE_SHIPPING_THRESHOLD = 999;
const SHIPPING_FEE = 99;
const MAX_QTY_PER_ITEM = 10;
const PAYMENT_METHODS = ["upi", "card", "cod"];
const ORDER_STATUSES = ["Ordered", "Processing", "Shipped", "Delivered", "Cancelled"];
const CANCELLABLE = ["Ordered", "Processing"];

const clean = (value, max = 200) => String(value ?? "").trim().slice(0, max);

const validateAddress = (address = {}) => {
  const normalized = {
    name: clean(address.name, 80),
    phone: clean(address.phone, 20),
    address: clean(address.address, 300),
    city: clean(address.city, 80),
    state: clean(address.state, 80),
    pincode: clean(address.pincode, 10),
  };
  if (Object.values(normalized).some((value) => !value)) return { error: "Please complete every address field." };
  if (!/^\d{6}$/.test(normalized.pincode)) return { error: "Pincode must be 6 digits." };
  if (normalized.phone.replace(/\D/g, "").length < 10) return { error: "Please enter a valid phone number." };
  return { address: normalized };
};

const restock = (items) =>
  Promise.all(
    items
      .filter((item) => item.productId)
      .map((item) => Product.updateOne({ _id: item.productId, stock: { $type: "number" } }, { $inc: { stock: item.quantity } }))
  );

export const createOrder = async (req, res) => {
  try {
    const { items, address, paymentMethod, notes, clearCartAfterOrder } = req.body || {};

    if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
      return res.status(400).json({ error: "Your order must contain between 1 and 30 items." });
    }
    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({ error: "Please choose a valid payment method." });
    }
    const addressResult = validateAddress(address);
    if (addressResult.error) return res.status(400).json({ error: addressResult.error });

    // Prices, names and images always come from the database, never from the browser.
    const orderItems = [];
    const stockTracked = new Set();
    for (const item of items) {
      const productId = String(item?.productId || item?.productKey || "");
      const quantity = Number(item?.quantity);

      if (!isObjectId(productId)) return res.status(400).json({ error: "One of the items is no longer available." });
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY_PER_ITEM) {
        return res.status(400).json({ error: `Quantity must be between 1 and ${MAX_QTY_PER_ITEM}.` });
      }

      const product = await Product.findById(productId).lean();
      if (!product) return res.status(400).json({ error: "One of the items is no longer available." });

      if (typeof product.stock === "number") stockTracked.add(String(product._id));
      const sizes = Array.isArray(product.size) ? product.size : [];
      const selectedSize = sizes.includes(item.selectedSize) ? item.selectedSize : sizes[0] || "Free Size";

      orderItems.push({
        productId: product._id,
        productKey: String(product._id),
        name: product.name,
        image: product.image,
        category: product.category,
        color: product.color,
        quantity,
        price: product.price,
        originalPrice: product.originalPrice,
        selectedSize,
      });
    }

    // Reserve stock atomically per item; roll back what was reserved if any item is short.
    // Legacy products without a stock field are treated as untracked.
    const reserved = [];
    for (const item of orderItems) {
      if (!stockTracked.has(String(item.productId))) continue;
      const result = await Product.updateOne(
        { _id: item.productId, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      );
      if (result.modifiedCount !== 1) {
        await restock(reserved);
        return res.status(409).json({ error: `Only limited stock is left for "${item.name}". Please reduce the quantity.` });
      }
      reserved.push(item);
    }

    const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;

    let order;
    try {
      order = await Order.create({
        userId: req.user.id,
        items: orderItems,
        address: addressResult.address,
        paymentMethod,
        paymentStatus: "pending",
        orderStatus: "Ordered",
        subtotal,
        shipping,
        total: subtotal + shipping,
        notes: clean(notes, 500) || undefined,
      });
    } catch (error) {
      await restock(reserved);
      throw error;
    }

    if (clearCartAfterOrder) {
      await User.updateOne({ _id: req.user.id }, { $set: { cart: [] } });
    }

    return res.status(201).json({ message: "Order created successfully", order });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to create order" });
  }
};

export const getOrders = async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    return res.json({ orders });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to fetch orders" });
  }
};

export const getOrderById = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid order id" });

    const order = await Order.findById(req.params.id).lean();
    if (!order) return res.status(404).json({ error: "Order not found" });
    if (String(order.userId) !== String(req.user.id) && req.user.role !== "admin") {
      return res.status(403).json({ error: "Unauthorized" });
    }
    return res.json({ order });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to fetch order" });
  }
};

export const cancelOrder = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid order id" });

    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id, orderStatus: { $in: CANCELLABLE } },
      { $set: { orderStatus: "Cancelled" } },
      { new: true }
    );
    if (!order) {
      return res.status(400).json({ error: "This order can no longer be cancelled. Please contact the store." });
    }
    await restock(order.items);
    return res.json({ message: "Order cancelled", order });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to cancel order" });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!isObjectId(req.params.id)) return res.status(400).json({ error: "Invalid order id" });
    if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: "Invalid order status" });

    const existing = await Order.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Order not found" });

    const wasCancelled = existing.orderStatus === "Cancelled";
    existing.orderStatus = status;
    if (status === "Delivered") {
      existing.deliveryDate = new Date();
      if (existing.paymentStatus === "pending") existing.paymentStatus = "completed";
    }
    await existing.save();

    if (!wasCancelled && status === "Cancelled") await restock(existing.items);

    return res.json({ message: "Order status updated successfully", order: existing });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to update order" });
  }
};

export const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find().populate("userId", "firstName lastName email phone").sort({ createdAt: -1 }).lean();
    return res.json({ count: orders.length, orders });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to fetch orders" });
  }
};
