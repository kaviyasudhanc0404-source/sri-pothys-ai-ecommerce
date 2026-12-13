import express from "express";
import {
  addAddress,
  addToCart,
  addToWishlist,
  clearCart,
  deleteAddress,
  getAddresses,
  getCart,
  getWishlist,
  removeFromCart,
  removeFromWishlist,
  updateAddress,
  updateCartItem,
  updatePreferences,
} from "../controllers/userController.js";
import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

router.use(authenticateToken);

router.get("/addresses", getAddresses);
router.post("/addresses", addAddress);
router.put("/addresses/:addressId", updateAddress);
router.delete("/addresses/:addressId", deleteAddress);

router.get("/wishlist", getWishlist);
router.post("/wishlist", addToWishlist);
router.delete("/wishlist/:productId", removeFromWishlist);

router.put("/preferences", updatePreferences);

router.get("/cart", getCart);
router.post("/cart", addToCart);
router.put("/cart/:itemId", updateCartItem);
router.delete("/cart/:itemId", removeFromCart);
router.delete("/cart", clearCart);

export default router;
