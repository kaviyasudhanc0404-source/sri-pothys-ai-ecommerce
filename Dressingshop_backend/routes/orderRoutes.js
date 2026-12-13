import express from "express";
import {
  cancelOrder,
  createOrder,
  getAllOrders,
  getOrderById,
  getOrders,
  updateOrderStatus,
} from "../controllers/orderController.js";
import { authenticateToken, authorizeAdmin } from "../middleware/auth.js";

const router = express.Router();

router.post("/", authenticateToken, createOrder);
router.get("/user/orders", authenticateToken, getOrders);
router.put("/:id/cancel", authenticateToken, cancelOrder);
router.get("/:id", authenticateToken, getOrderById);

router.put("/:id/status", authenticateToken, authorizeAdmin, updateOrderStatus);
router.get("/", authenticateToken, authorizeAdmin, getAllOrders);

export default router;
