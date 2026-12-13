import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { isInStock } from "@/services/catalog";
import { getErrorMessage } from "@/lib/utils";
import type { Product } from "@/types";

/** Bag + wishlist actions with consistent sign-in prompts and feedback toasts. */
export const useShopActions = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();

  const promptSignIn = useCallback(
    (message: string) => {
      toast(message, {
        action: { label: "Sign in", onClick: () => navigate("/login", { state: { from: location.pathname } }) },
      });
    },
    [location.pathname, navigate]
  );

  const addToBag = useCallback(
    async (product: Product, size?: string, quantity = 1) => {
      if (!isAuthenticated) {
        promptSignIn("Sign in to add pieces to your bag");
        return false;
      }
      if (!isInStock(product)) {
        toast.error("This piece is sold out");
        return false;
      }
      try {
        await addToCart(product, size, quantity);
        toast.success("Added to your bag", {
          description: product.name,
          action: { label: "View bag", onClick: () => navigate("/cart") },
        });
        return true;
      } catch (error) {
        toast.error("Couldn't add to bag", { description: getErrorMessage(error) });
        return false;
      }
    },
    [addToCart, isAuthenticated, navigate, promptSignIn]
  );

  const toggleSaved = useCallback(
    async (product: Product) => {
      if (!isAuthenticated) {
        promptSignIn("Sign in to save favourites");
        return;
      }
      try {
        const saved = await toggleWishlist(product);
        toast.success(saved ? "Saved to wishlist" : "Removed from wishlist", { description: product.name });
      } catch (error) {
        toast.error("Couldn't update wishlist", { description: getErrorMessage(error) });
      }
    },
    [isAuthenticated, promptSignIn, toggleWishlist]
  );

  return { addToBag, toggleSaved, isSaved: isInWishlist, promptSignIn };
};
