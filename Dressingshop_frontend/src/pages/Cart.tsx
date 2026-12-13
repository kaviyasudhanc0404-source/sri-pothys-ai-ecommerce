import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Lock, Minus, Plus, ShoppingBag, Sparkles, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHero, SmartImage, Spinner } from "@/components/ui/primitives";
import { useCart } from "@/context/CartContext";
import { cn, formatPrice, FREE_SHIPPING_THRESHOLD, getErrorMessage, shippingFor } from "@/lib/utils";

const MAX_QTY = 10;

const Cart = () => {
  const navigate = useNavigate();
  const { items, totalItems, totalPrice, isLoading, updateQuantity, removeFromCart } = useCart();
  const [pending, setPending] = useState<string | null>(null);

  const shipping = shippingFor(totalPrice);
  const savings = items.reduce((sum, item) => sum + Math.max(0, item.originalPrice - item.price) * item.quantity, 0);
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - totalPrice);
  const progress = Math.min(100, (totalPrice / FREE_SHIPPING_THRESHOLD) * 100);

  const run = async (itemId: string, action: () => Promise<void>) => {
    setPending(itemId);
    try {
      await action();
    } catch (error) {
      toast.error("Couldn't update your bag", { description: getErrorMessage(error) });
    } finally {
      setPending(null);
    }
  };

  if (isLoading && items.length === 0) {
    return (
      <div className="container flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <>
        <PageHero kicker="Your bag" title="Your bag is empty" />
        <div className="container py-14">
          <EmptyState icon={<ShoppingBag className="h-6 w-6" />} title="Nothing here yet" description="Explore the collection, or let the AI Stylist pick pieces for you." action={{ label: "Start shopping", to: "/products" }} />
          <div className="mt-4 text-center">
            <Link to="/ai-stylist" className="btn-ghost">
              <Sparkles className="h-4 w-4" /> Try the AI Stylist
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHero
        kicker="Your bag"
        title={
          <>
            {totalItems} piece{totalItems === 1 ? "" : "s"}, <span className="italic text-sheen">ready</span>
          </>
        }
      />

      <section className="container grid gap-8 py-10 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="surface mb-5 p-4 sm:p-5">
            <div className="flex items-center gap-3 text-sm">
              <Truck className="h-4 w-4 shrink-0" />
              {remaining > 0 ? (
                <span>
                  Add <strong>{formatPrice(remaining)}</strong> more for free shipping
                </span>
              ) : (
                <span className="font-semibold text-success">You've unlocked free shipping</span>
              )}
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <motion.div initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 0.8, ease: "easeOut" }} className="bg-sheen h-full rounded-full" />
            </div>
          </div>

          <ul className="space-y-3">
            <AnimatePresence initial={false}>
              {items.map((item) => (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -40 }}
                  className={cn("surface flex gap-4 p-3 sm:p-4", pending === item.id && "opacity-60")}
                >
                  <Link to={`/products/${item.productKey}`} className="relative h-32 w-24 shrink-0 overflow-hidden rounded-2xl sm:h-36 sm:w-28">
                    <SmartImage src={item.image} alt={item.name} className="absolute inset-0 h-full w-full object-cover" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="kicker truncate">{item.category}</p>
                        <Link to={`/products/${item.productKey}`} className="mt-1 line-clamp-2 font-semibold hover:underline">
                          {item.name}
                        </Link>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Size {item.selectedSize}
                          {item.color && ` · ${item.color}`}
                        </p>
                      </div>
                      <button onClick={() => void run(item.id, () => removeFromCart(item.id))} disabled={pending === item.id} className="btn-icon !h-9 !w-9 shrink-0 border-0" aria-label={`Remove ${item.name}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                      <div className="flex items-center rounded-full border border-border">
                        <button
                          onClick={() => void run(item.id, () => (item.quantity <= 1 ? removeFromCart(item.id) : updateQuantity(item.id, item.quantity - 1)))}
                          disabled={pending === item.id}
                          className="btn-icon !h-9 !w-9 border-0"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-sm font-semibold tabular-nums">{item.quantity}</span>
                        <button
                          onClick={() => void run(item.id, () => updateQuantity(item.id, item.quantity + 1))}
                          disabled={pending === item.id || item.quantity >= MAX_QTY}
                          className="btn-icon !h-9 !w-9 border-0"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{formatPrice(item.price * item.quantity)}</p>
                        {item.originalPrice > item.price && <p className="text-xs text-muted-foreground line-through">{formatPrice(item.originalPrice * item.quantity)}</p>}
                      </div>
                    </div>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="surface-strong p-6">
            <h2 className="text-3xl">Summary</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd>{formatPrice(totalPrice)}</dd>
              </div>
              {savings > 0 && (
                <div className="flex justify-between text-success">
                  <dt>You save</dt>
                  <dd>−{formatPrice(savings)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Shipping</dt>
                <dd>{shipping ? formatPrice(shipping) : "Free"}</dd>
              </div>
              <div className="flex items-end justify-between border-t border-border pt-4">
                <dt className="font-semibold">Total</dt>
                <dd className="font-display text-4xl leading-none">{formatPrice(totalPrice + shipping)}</dd>
              </div>
            </dl>
            <button onClick={() => navigate("/checkout")} className="btn-sheen mt-6 hidden w-full !min-h-14 md:inline-flex">
              Checkout <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5" /> Pay on delivery · cash, UPI or card
            </p>
          </div>
          <Link to="/products" className="btn-ghost mt-3 w-full">
            Continue shopping
          </Link>
        </aside>
      </section>

      <div className="fixed inset-x-3 bottom-[5.5rem] z-40 md:hidden">
        <div className="surface-strong flex items-center gap-3 !rounded-full p-2 pl-5">
          <div className="flex-1">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="font-semibold">{formatPrice(totalPrice + shipping)}</p>
          </div>
          <button onClick={() => navigate("/checkout")} className="btn-sheen !min-h-11">
            Checkout <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="h-20 md:hidden" />
    </>
  );
};

export default Cart;
