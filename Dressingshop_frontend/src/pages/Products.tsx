import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import { ProductGrid } from "@/components/ProductCard";
import QuickViewModal from "@/components/QuickViewModal";
import { EmptyState, PageHero } from "@/components/ui/primitives";
import { useProducts } from "@/hooks/useCatalog";
import { AUDIENCE_LABELS, isInStock } from "@/services/catalog";
import { cn, colorSwatch, formatPrice } from "@/lib/utils";
import type { Audience, Product } from "@/types";

const SORTS = [
  { value: "popular", label: "Most popular" },
  { value: "new", label: "New in" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
];

const AUDIENCES: Audience[] = ["women", "men", "kids"];

const Products = () => {
  const { data: products = [], isLoading, isError, refetch } = useProducts();
  const [params, setParams] = useSearchParams();
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState(params.get("q") || "");

  const query = params.get("q") || "";
  const category = params.get("category") || "";
  const occasion = params.get("occasion") || "";
  const audience = (params.get("for") || "") as Audience | "";
  const color = params.get("color") || "";
  const sort = params.get("sort") || "popular";
  const inStockOnly = params.get("stock") === "1";

  const maxPrice = useMemo(() => Math.max(1000, ...products.map((product) => product.price)), [products]);
  const priceCap = Number(params.get("max")) || maxPrice;

  useEffect(() => {
    setSearchDraft(query);
  }, [query]);

  const update = (key: string, value?: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  // Debounce typing into the URL.
  useEffect(() => {
    const timer = setTimeout(() => searchDraft !== query && update("q", searchDraft.trim()), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  const options = useMemo(() => {
    const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort();
    return {
      categories: unique(products.map((product) => product.category)),
      occasions: unique(products.map((product) => product.occasion)),
      colors: unique(products.map((product) => product.color)),
    };
  }, [products]);

  const filtered = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const result = products.filter((product) => {
      if (category && product.category !== category) return false;
      if (occasion && product.occasion !== occasion) return false;
      if (audience && product.audience !== audience) return false;
      if (color && product.color !== color) return false;
      if (product.price > priceCap) return false;
      if (inStockOnly && !isInStock(product)) return false;
      if (terms.length) {
        const haystack = `${product.name} ${product.category} ${product.occasion} ${product.color} ${product.description}`.toLowerCase();
        if (!terms.every((term) => haystack.includes(term))) return false;
      }
      return true;
    });
    const sorters: Record<string, (a: Product, b: Product) => number> = {
      popular: (a, b) => b.reviews - a.reviews,
      new: (a, b) => Number(b.isNew) - Number(a.isNew) || b.reviews - a.reviews,
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating,
    };
    return result.sort(sorters[sort] || sorters.popular);
  }, [products, category, occasion, audience, color, priceCap, inStockOnly, query, sort]);

  const activeFilters = [
    query && { key: "q", label: `“${query}”` },
    category && { key: "category", label: category },
    occasion && { key: "occasion", label: occasion },
    audience && { key: "for", label: AUDIENCE_LABELS[audience] },
    color && { key: "color", label: color },
    priceCap < maxPrice && { key: "max", label: `Under ${formatPrice(priceCap)}` },
    inStockOnly && { key: "stock", label: "In stock" },
  ].filter(Boolean) as { key: string; label: string }[];

  const clearAll = () => {
    setSearchDraft("");
    setParams(sort !== "popular" ? { sort } : {}, { replace: true });
  };

  const refinePanel = (
    <div className="space-y-7">
      <div>
        <p className="kicker mb-3">Category</p>
        <div className="flex flex-wrap gap-2">
          {options.categories.map((option) => (
            <button key={option} onClick={() => update("category", category === option ? "" : option)} className={cn("chip", category === option && "chip-active")}>
              {option}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="kicker mb-3">Colour</p>
        <div className="flex flex-wrap gap-2.5">
          {options.colors.map((option) => (
            <button
              key={option}
              onClick={() => update("color", color === option ? "" : option)}
              title={option}
              aria-label={option}
              aria-pressed={color === option}
              className={cn("h-9 w-9 rounded-full border-2 transition", color === option ? "scale-110 border-foreground" : "border-border hover:scale-105")}
              style={{ background: colorSwatch(option) }}
            />
          ))}
        </div>
      </div>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="kicker">Max price</p>
          <span className="text-sm font-semibold">{formatPrice(priceCap)}</span>
        </div>
        <input
          type="range"
          min={500}
          max={maxPrice}
          step={500}
          value={Math.min(priceCap, maxPrice)}
          onChange={(event) => update("max", Number(event.target.value) >= maxPrice ? "" : event.target.value)}
          className="w-full accent-[hsl(var(--rose))]"
          aria-label="Maximum price"
        />
      </div>
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border p-4">
        <span className="text-sm font-medium">Only show in-stock pieces</span>
        <input type="checkbox" checked={inStockOnly} onChange={(event) => update("stock", event.target.checked ? "1" : "")} className="h-5 w-5 accent-[hsl(var(--rose))]" />
      </label>
    </div>
  );

  return (
    <>
      <PageHero
        kicker="The collection"
        title={
          <>
            Shop <span className="italic text-sheen">{category || "everything"}</span>
          </>
        }
        description={isLoading ? "Loading the latest styles…" : `${products.length} styles across ${options.categories.length} collections — filter by mood, colour and budget.`}
      />

      {/* Sticky command bar */}
      <div className="sticky top-[76px] z-30 sm:top-[84px]">
        <div className="container py-3">
          <div className="surface-strong flex flex-wrap items-center gap-2 !rounded-[1.75rem] p-2">
            <label className="field-focus flex h-11 min-w-0 flex-1 basis-56 items-center gap-2 rounded-full border border-transparent bg-muted/60 px-4">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                placeholder="Search the collection"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
                aria-label="Search the collection"
              />
              {searchDraft && (
                <button onClick={() => setSearchDraft("")} aria-label="Clear search">
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              )}
            </label>
            <div className="flex items-center gap-1 rounded-full bg-muted/60 p-1">
              {[{ value: "", label: "All" }, ...AUDIENCES.map((value) => ({ value, label: AUDIENCE_LABELS[value] }))].map((option) => (
                <button
                  key={option.label}
                  onClick={() => update("for", option.value)}
                  className={cn("h-9 rounded-full px-3.5 text-xs font-semibold transition", audience === option.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <select value={sort} onChange={(event) => update("sort", event.target.value === "popular" ? "" : event.target.value)} className="input !h-11 !w-auto !rounded-full !bg-muted/60 !border-transparent text-xs font-semibold" aria-label="Sort">
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <button onClick={() => setSheetOpen(true)} className="btn-primary !min-h-11">
              <SlidersHorizontal className="h-4 w-4" /> Refine
              {activeFilters.length > 0 && <span className="rounded-full bg-background/20 px-1.5 font-mono text-[10px]">{activeFilters.length}</span>}
            </button>
          </div>
        </div>
      </div>

      <div className="container pb-10">
        <div className="mb-6 flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {options.occasions.map((option) => (
            <button key={option} onClick={() => update("occasion", occasion === option ? "" : option)} className={cn("chip shrink-0", occasion === option && "chip-active")}>
              {option}
            </button>
          ))}
        </div>

        {activeFilters.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">{filtered.length} results ·</span>
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                onClick={() => (filter.key === "q" ? setSearchDraft("") : update(filter.key, ""))}
                className="chip !min-h-8 bg-muted/60"
              >
                {filter.label} <X className="h-3 w-3" />
              </button>
            ))}
            <button onClick={clearAll} className="text-xs font-semibold text-rose hover:underline">
              Clear all
            </button>
          </div>
        )}

        {isError ? (
          <EmptyState icon={<RefreshCw className="h-6 w-6" />} title="Couldn't load the collection" description="The store server didn't respond. Please try again." />
        ) : !isLoading && filtered.length === 0 ? (
          <div className="surface mx-auto max-w-lg px-6 py-14 text-center">
            <h2 className="text-3xl">Nothing matches — yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">Try removing a filter, or ask the AI Stylist for ideas.</p>
            <button onClick={clearAll} className="btn-primary mt-6">
              Clear filters
            </button>
          </div>
        ) : (
          <ProductGrid products={filtered} loading={isLoading} onQuickView={setQuickView} skeletons={12} />
        )}
        {isError && (
          <div className="mt-4 text-center">
            <button onClick={() => void refetch()} className="btn-outline">
              <RefreshCw className="h-4 w-4" /> Retry
            </button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {sheetOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheetOpen(false)} className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm" />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 32 }}
              className="surface-strong fixed inset-y-2 right-2 z-[71] flex w-[min(420px,calc(100vw-1rem))] flex-col overflow-hidden"
              aria-label="Refine results"
            >
              <div className="flex items-center justify-between border-b border-border px-6 py-4">
                <h2 className="text-3xl">Refine</h2>
                <button onClick={() => setSheetOpen(false)} className="btn-icon" aria-label="Close">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6">{refinePanel}</div>
              <div className="flex gap-2 border-t border-border p-4">
                <button onClick={clearAll} className="btn-outline flex-1">
                  Clear
                </button>
                <button onClick={() => setSheetOpen(false)} className="btn-primary flex-[2]">
                  Show {filtered.length} results
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <QuickViewModal product={quickView} onClose={() => setQuickView(null)} />
    </>
  );
};

export default Products;
