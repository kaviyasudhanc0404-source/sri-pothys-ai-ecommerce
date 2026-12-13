import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowUpRight, Heart, Minus, Plus, RotateCcw, Share2, ShieldCheck, ShoppingBag, Sparkles, Truck, Zap } from "lucide-react";
import { toast } from "sonner";
import { ProductGrid } from "@/components/ProductCard";
import QuickViewModal from "@/components/QuickViewModal";
import { EmptyState, SectionHeader, SmartImage, Spinner, Stars } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { PRODUCTS_KEY, useProduct, useProducts } from "@/hooks/useCatalog";
import { useShopActions } from "@/hooks/useShopActions";
import { isInStock, submitReview } from "@/services/catalog";
import { cn, colorSwatch, discountPercent, formatDate, formatPrice, FREE_SHIPPING_THRESHOLD, getErrorMessage, trackSpotlight } from "@/lib/utils";
import type { CartItem, Product } from "@/types";

const MAX_QTY = 10;

const ProductDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, token, user } = useAuth();
  const { addToBag, toggleSaved, isSaved, promptSignIn } = useShopActions();
  const { data: product, isLoading, isError } = useProduct(id);
  const { data: catalog = [] } = useProducts();

  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    setSize(product?.size[0] || "");
    setQuantity(1);
  }, [product?.id, product?.size]);

  useEffect(() => {
    if (product) document.title = `${product.name} · Sri Pothys`;
    return () => {
      document.title = "Sri Pothys Silks & Readymades";
    };
  }, [product]);

  const related = useMemo(() => {
    if (!product) return [];
    return catalog
      .filter((item) => item.id !== product.id)
      .map((item) => ({
        item,
        score:
          (item.occasion === product.occasion ? 3 : 0) +
          (item.audience === product.audience ? 2 : 0) +
          (item.category === product.category ? 1 : 0) +
          (item.color !== product.color ? 0.5 : 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(({ item }) => item);
  }, [catalog, product]);

  const validId = Boolean(id && /^[a-f\d]{24}$/i.test(id));

  if (!validId || (isError && !product)) {
    return (
      <div className="container py-20">
        <EmptyState icon={<ShoppingBag className="h-6 w-6" />} title="This piece isn't available" description="It may have sold out or been removed from the collection." action={{ label: "Browse the collection", to: "/products" }} />
      </div>
    );
  }

  if (isLoading || !product) {
    return (
      <div className="container grid gap-8 py-10 lg:grid-cols-2">
        <div className="skeleton aspect-[4/5] rounded-[2rem]" />
        <div className="space-y-4 pt-4">
          <div className="skeleton h-4 w-32 rounded-full" />
          <div className="skeleton h-12 w-3/4 rounded-2xl" />
          <div className="skeleton h-8 w-40 rounded-full" />
          <div className="skeleton h-24 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const inStock = isInStock(product);
  const discount = discountPercent(product.price, product.originalPrice);
  const maxQty = Math.min(MAX_QTY, product.stock ?? MAX_QTY);
  const saved = isSaved(product.id);
  const alreadyReviewed = Boolean(user && product.reviewEntries.some((entry) => entry.userId === user.id));

  const handleAdd = async () => {
    setBusy(true);
    await addToBag(product, size, quantity);
    setBusy(false);
  };

  const handleBuyNow = () => {
    if (!isAuthenticated) return promptSignIn("Sign in to check out");
    if (!inStock) return;
    const buyNow: CartItem = {
      id: "buy-now",
      productKey: product.id,
      name: product.name,
      image: product.image,
      category: product.category,
      color: product.color,
      price: product.price,
      originalPrice: product.originalPrice,
      quantity,
      selectedSize: size || product.size[0],
    };
    navigate("/checkout", { state: { buyNow } });
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: product.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      /* user cancelled */
    }
  };

  const handleReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) return promptSignIn("Sign in to write a review");
    if (comment.trim().length < 3) return toast.error("Please write a few words about the piece");
    setPosting(true);
    try {
      const updated = await submitReview(product.id, { rating, comment: comment.trim() }, token);
      queryClient.setQueryData(["product", product.id], updated);
      void queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY });
      setComment("");
      toast.success("Thanks for your review!");
    } catch (error) {
      toast.error("Couldn't post your review", { description: getErrorMessage(error) });
    } finally {
      setPosting(false);
    }
  };

  return (
    <>
      <div className="container pt-6">
        <nav className="flex items-center gap-2 text-xs text-muted-foreground" aria-label="Breadcrumb">
          <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/products"))} className="btn-ghost !min-h-8 !px-3">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
          <Link to="/products" className="hover:text-foreground">Shop</Link>
          <span>/</span>
          <Link to={`/products?category=${encodeURIComponent(product.category)}`} className="hover:text-foreground">{product.category}</Link>
        </nav>
      </div>

      <section className="container grid gap-8 py-6 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        {/* Visual */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="lg:sticky lg:top-28 lg:self-start">
          <div onMouseMove={trackSpotlight} className="spotlight group relative aspect-[4/5] overflow-hidden rounded-[2rem] border border-border bg-muted">
            <SmartImage src={product.image} alt={product.name} className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.2s] group-hover:scale-[1.04]" />
            <div className="absolute left-4 top-4 flex flex-wrap gap-2">
              {product.isNew && <span className="chip !min-h-7 bg-background/80 backdrop-blur">New in</span>}
              {discount > 0 && <span className="chip !min-h-7 border-transparent bg-rose text-white">−{discount}%</span>}
              {!inStock && <span className="chip !min-h-7 bg-background/80 backdrop-blur">Sold out</span>}
            </div>
            <div className="absolute right-4 top-4 flex flex-col gap-2">
              <button onClick={() => void toggleSaved(product)} className={cn("btn-icon bg-background/80 backdrop-blur", saved && "text-rose")} aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}>
                <Heart className={cn("h-5 w-5", saved && "fill-current")} />
              </button>
              <button onClick={() => void handleShare()} className="btn-icon bg-background/80 backdrop-blur" aria-label="Share">
                <Share2 className="h-5 w-5" />
              </button>
            </div>
            <div className="absolute inset-x-4 bottom-4 flex items-center justify-between rounded-2xl bg-background/75 px-4 py-3 text-xs backdrop-blur-md">
              <span className="font-mono uppercase tracking-[0.2em] text-muted-foreground">{product.sku || "Sri Pothys"}</span>
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full border border-border" style={{ background: colorSwatch(product.color) }} />
                {product.color}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Details */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="flex flex-col">
          <p className="kicker">{product.category} · {product.occasion}</p>
          <h1 className="mt-3 text-balance text-4xl leading-[1.02] sm:text-5xl">{product.name}</h1>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            {product.reviews > 0 ? (
              <a href="#reviews" className="flex items-center gap-2 hover:underline">
                <Stars value={product.rating} /> {product.rating.toFixed(1)} · {product.reviews} review{product.reviews === 1 ? "" : "s"}
              </a>
            ) : (
              <span className="text-muted-foreground">No reviews yet</span>
            )}
            {product.stock !== undefined && product.stock > 0 && product.stock <= 5 && <span className="chip !min-h-7 border-gold/50 text-gold">Only {product.stock} left</span>}
          </div>

          <div className="mt-6 flex items-end gap-3">
            <span className="font-display text-5xl leading-none">{formatPrice(product.price)}</span>
            {discount > 0 && (
              <>
                <span className="pb-1 text-lg text-muted-foreground line-through">{formatPrice(product.originalPrice)}</span>
                <span className="pb-1.5 text-sm font-semibold text-success">Save {formatPrice(product.originalPrice - product.price)}</span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Inclusive of all taxes</p>

          {product.description && <p className="mt-6 max-w-xl leading-relaxed text-muted-foreground">{product.description}</p>}

          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <p className="kicker">Size</p>
              <span className="text-xs text-muted-foreground">Selected: {size}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.size.map((option) => (
                <button key={option} onClick={() => setSize(option)} className={cn("chip min-w-[3.25rem] justify-center", size === option && "chip-active")} aria-pressed={size === option}>
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-center gap-4">
            <p className="kicker">Qty</p>
            <div className="flex items-center rounded-full border border-border">
              <button onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="btn-icon !h-10 !w-10 border-0" aria-label="Decrease quantity" disabled={quantity <= 1}>
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-semibold tabular-nums">{quantity}</span>
              <button onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))} className="btn-icon !h-10 !w-10 border-0" aria-label="Increase quantity" disabled={quantity >= maxQty}>
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <button onClick={() => void handleAdd()} disabled={!inStock || busy} className="btn-outline !min-h-14">
              {busy ? <Spinner className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />} {inStock ? "Add to bag" : "Sold out"}
            </button>
            <button onClick={handleBuyNow} disabled={!inStock} className="btn-sheen !min-h-14">
              <Zap className="h-4 w-4" /> Buy now
            </button>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-2 text-center text-[11px] leading-tight text-muted-foreground sm:text-xs">
            {[
              { icon: Truck, text: `Free shipping over ${formatPrice(FREE_SHIPPING_THRESHOLD)}` },
              { icon: RotateCcw, text: "7-day easy returns" },
              { icon: ShieldCheck, text: "Pay on delivery" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="surface flex flex-col items-center gap-2 !rounded-2xl px-2 py-4">
                <Icon className="h-5 w-5 text-foreground" />
                {text}
              </div>
            ))}
          </div>

          <Link to="/ai-stylist" className="surface group mt-6 flex items-center gap-4 !rounded-2xl p-4 transition hover:border-foreground/30">
            <span className="bg-sheen flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Not sure it suits you?</span>
              <span className="block text-xs text-muted-foreground">Upload a photo and the AI Stylist will suggest matching pieces.</span>
            </span>
            <ArrowUpRight className="h-5 w-5 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
          </Link>
        </motion.div>
      </section>

      {/* Reviews */}
      <section id="reviews" className="container scroll-mt-28 py-14">
        <SectionHeader kicker="Reviews" title={<>What customers <span className="italic text-sheen">say</span></>} />
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <form onSubmit={handleReview} className="surface flex flex-col gap-4 p-6">
            <div className="flex items-end gap-3">
              <span className="font-display text-6xl leading-none">{product.rating ? product.rating.toFixed(1) : "–"}</span>
              <div className="pb-1">
                <Stars value={product.rating} />
                <p className="mt-1 text-xs text-muted-foreground">{product.reviews} review{product.reviews === 1 ? "" : "s"}</p>
              </div>
            </div>
            <div className="h-px bg-border" />
            {alreadyReviewed ? (
              <p className="text-sm text-muted-foreground">Thanks — you've already reviewed this piece.</p>
            ) : (
              <>
                <p className="text-sm font-semibold">{isAuthenticated ? "Write a review" : "Bought this? Sign in to review it."}</p>
                <div className="flex gap-1" role="radiogroup" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      type="button"
                      key={value}
                      onClick={() => setRating(value)}
                      role="radio"
                      aria-checked={rating === value}
                      aria-label={`${value} star${value > 1 ? "s" : ""}`}
                      className={cn("text-2xl transition", value <= rating ? "text-gold" : "text-muted-foreground/30")}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={4} maxLength={800} placeholder="Fabric, fit, colour, how it felt to wear…" className="input" aria-label="Review" />
                <button type="submit" disabled={posting} className="btn-primary">
                  {posting ? <Spinner className="h-4 w-4" /> : null} {isAuthenticated ? "Post review" : "Sign in to review"}
                </button>
              </>
            )}
          </form>

          <div className="space-y-3">
            {product.reviewEntries.length === 0 ? (
              <div className="surface flex h-full min-h-40 items-center justify-center p-6 text-center text-sm text-muted-foreground">{product.reviews > 0 ? "No written reviews yet — tell others how this piece looks and feels." : "Be the first to share how this piece looks and feels."}</div>
            ) : (
              product.reviewEntries.slice(0, 8).map((entry) => (
                <article key={entry.id} className="surface p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-sm font-semibold">{entry.name.charAt(0).toUpperCase()}</span>
                      <div>
                        <p className="text-sm font-semibold">{entry.name}</p>
                        {entry.createdAt && <p className="text-xs text-muted-foreground">{formatDate(entry.createdAt)}</p>}
                      </div>
                    </div>
                    <Stars value={entry.rating} />
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{entry.comment}</p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="container pb-16">
          <SectionHeader kicker="Complete the look" title={<>Pairs well <span className="italic text-sheen">with</span></>} action={{ label: "Shop all", to: "/products" }} />
          <ProductGrid products={related} onQuickView={setQuickView} />
        </section>
      )}

      {/* Mobile sticky purchase bar */}
      <div className="fixed inset-x-3 bottom-[5.5rem] z-40 md:hidden">
        <div className="surface-strong flex items-center gap-3 !rounded-full p-2 pl-5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-muted-foreground">{size} · Qty {quantity}</p>
            <p className="font-semibold">{formatPrice(product.price * quantity)}</p>
          </div>
          <button onClick={() => void handleAdd()} disabled={!inStock || busy} className="btn-icon" aria-label="Add to bag">
            <ShoppingBag className="h-5 w-5" />
          </button>
          <button onClick={handleBuyNow} disabled={!inStock} className="btn-sheen !min-h-11 !px-5">
            Buy now
          </button>
        </div>
      </div>
      <div className="h-20 md:hidden" />

      <QuickViewModal product={quickView} onClose={() => setQuickView(null)} />
    </>
  );
};

export default ProductDetail;
