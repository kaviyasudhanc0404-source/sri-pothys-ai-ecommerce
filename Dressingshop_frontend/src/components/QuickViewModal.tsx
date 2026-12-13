import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Heart, ShoppingBag, X } from "lucide-react";
import { SmartImage, Stars } from "@/components/ui/primitives";
import { useShopActions } from "@/hooks/useShopActions";
import { isInStock } from "@/services/catalog";
import { cn, discountPercent, formatPrice } from "@/lib/utils";
import type { Product } from "@/types";

const QuickViewModal = ({ product, onClose }: { product: Product | null; onClose: () => void }) => {
  const { addToBag, toggleSaved, isSaved } = useShopActions();
  const [size, setSize] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSize(product?.size[0] || "");
    if (!product) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [product, onClose]);

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
            className="surface-strong grid max-h-[92svh] w-full max-w-3xl overflow-y-auto rounded-b-none sm:rounded-b-3xl md:grid-cols-2"
          >
            <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[480px]">
              <SmartImage src={product.image} alt={product.name} className="absolute inset-0 h-full w-full object-cover" />
            </div>
            <div className="flex flex-col p-5 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <p className="kicker">{product.category} · {product.occasion}</p>
                <button onClick={onClose} className="btn-icon -mr-2 -mt-2" aria-label="Close">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <h2 className="mt-2 text-3xl leading-tight">{product.name}</h2>
              {product.reviews > 0 && (
                <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <Stars value={product.rating} /> {product.rating.toFixed(1)} · {product.reviews} reviews
                </div>
              )}
              <div className="mt-4 flex items-baseline gap-3">
                <span className="text-2xl font-bold">{formatPrice(product.price)}</span>
                {discountPercent(product.price, product.originalPrice) > 0 && (
                  <>
                    <span className="text-sm text-muted-foreground line-through">{formatPrice(product.originalPrice)}</span>
                    <span className="text-xs font-semibold text-success">Save {discountPercent(product.price, product.originalPrice)}%</span>
                  </>
                )}
              </div>
              {product.description && <p className="mt-4 line-clamp-4 text-sm leading-relaxed text-muted-foreground">{product.description}</p>}

              <p className="label mt-5">Size</p>
              <div className="flex flex-wrap gap-2">
                {product.size.map((option) => (
                  <button key={option} onClick={() => setSize(option)} className={cn("chip min-w-12 justify-center", size === option && "chip-active")}>
                    {option}
                  </button>
                ))}
              </div>

              <div className="mt-auto flex gap-2 pt-6">
                <button
                  onClick={async () => {
                    setBusy(true);
                    if (await addToBag(product, size)) onClose();
                    setBusy(false);
                  }}
                  disabled={busy || !isInStock(product)}
                  className="btn-primary flex-1"
                >
                  <ShoppingBag className="h-4 w-4" /> {isInStock(product) ? "Add to bag" : "Sold out"}
                </button>
                <button onClick={() => void toggleSaved(product)} className="btn-outline !px-0 w-11" aria-label="Toggle wishlist">
                  <Heart className={cn("h-4 w-4", isSaved(product.id) && "fill-rose text-rose")} />
                </button>
              </div>
              <Link to={`/products/${product.id}`} onClick={onClose} className="mt-3 inline-flex items-center justify-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
                Full details <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default QuickViewModal;
