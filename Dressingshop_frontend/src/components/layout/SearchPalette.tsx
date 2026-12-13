import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CornerDownLeft, Search, Sparkles, X } from "lucide-react";
import { SmartImage } from "@/components/ui/primitives";
import { useProducts } from "@/hooks/useCatalog";
import { cn, formatPrice } from "@/lib/utils";

const SUGGESTIONS = ["Silk saree", "Wedding", "Kurta", "Lehenga", "Festival", "Kids"];

const SearchPalette = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const navigate = useNavigate();
  const { data: products = [] } = useProducts();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 50);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = "";
    };
  }, [open]);

  const results = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return products
      .filter((product) => {
        const haystack = `${product.name} ${product.category} ${product.occasion} ${product.color}`.toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
      .slice(0, 6);
  }, [products, query]);

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  const submit = () => {
    if (results[active]) return go(`/products/${results[active].id}`);
    const trimmed = query.trim();
    go(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : "/products");
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-start justify-center bg-black/60 px-3 pt-[12vh] backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: -16, scale: 0.98, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -16, scale: 0.98, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            onClick={(event) => event.stopPropagation()}
            className="surface-strong ring-sheen w-full max-w-xl overflow-hidden"
            role="dialog"
            aria-label="Search products"
          >
            <div className="flex items-center gap-3 border-b border-border px-5">
              <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") onClose();
                  if (event.key === "Enter") submit();
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setActive((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
                  }
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setActive((index) => Math.max(index - 1, 0));
                  }
                }}
                placeholder="Search sarees, kurtas, colours, occasions…"
                className="h-16 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/70"
                aria-label="Search"
              />
              <button onClick={onClose} className="btn-icon -mr-2" aria-label="Close search">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2">
              {query.trim() === "" ? (
                <div className="p-3">
                  <p className="kicker mb-3">Popular right now</p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTIONS.map((suggestion) => (
                      <button key={suggestion} onClick={() => setQuery(suggestion)} className="chip">
                        {suggestion}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => go("/ai-stylist")} className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-muted/60 p-3 text-left transition hover:bg-muted">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sheen text-white animate-sheen">
                      <Sparkles className="h-5 w-5" />
                    </span>
                    <span className="flex-1">
                      <span className="block text-sm font-semibold">Not sure what to search?</span>
                      <span className="block text-xs text-muted-foreground">Upload a photo and let the AI Stylist pick for you</span>
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : results.length ? (
                results.map((product, index) => (
                  <button
                    key={product.id}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(`/products/${product.id}`)}
                    className={cn("flex w-full items-center gap-3 rounded-2xl p-2 text-left transition", index === active && "bg-muted")}
                  >
                    <SmartImage src={product.image} alt="" className="h-14 w-11 shrink-0 rounded-xl object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{product.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {product.category} · {product.color}
                      </span>
                    </span>
                    <span className="text-sm font-semibold">{formatPrice(product.price)}</span>
                  </button>
                ))
              ) : (
                <p className="p-6 text-center text-sm text-muted-foreground">No direct matches. Press Enter to search the whole shop.</p>
              )}
            </div>
            <div className="hidden items-center justify-between border-t border-border px-5 py-2.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground sm:flex">
              <span>↑↓ to browse</span>
              <span className="flex items-center gap-1">
                <CornerDownLeft className="h-3 w-3" /> to open
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SearchPalette;
