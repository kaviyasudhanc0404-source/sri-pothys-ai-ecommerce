import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Camera, MapPin, RefreshCw, ScanLine, ShieldCheck, Sparkles, Truck, Wand2 } from "lucide-react";
import ProductCard, { ProductCardSkeleton, ProductGrid } from "@/components/ProductCard";
import QuickViewModal from "@/components/QuickViewModal";
import { STORE } from "@/components/layout/Footer";
import { Marquee, SectionHeader, SmartImage } from "@/components/ui/primitives";
import { useProducts } from "@/hooks/useCatalog";
import { isTrending } from "@/services/catalog";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

const HERO_IMAGES = {
  silk: "/images/looks/paithani-peacock-blue.webp",
  scan: "/images/looks/lehenga-ivory-mirror.webp",
};

const FOUNDED = 2000;
const fadeUp = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { duration: 0.6 } };

const Hero = ({ productCount, avgRating }: { productCount?: number; avgRating?: number }) => (
  <section className="relative overflow-hidden">
    <div className="grid-lines absolute inset-0" />
    <div className="aurora-blob -left-32 top-10 h-[28rem] w-[28rem] bg-rose/25" />
    <div className="aurora-blob right-0 top-40 h-[24rem] w-[24rem] bg-violet/20 [animation-delay:-5s]" />
    <div className="aurora-blob bottom-0 left-1/3 h-80 w-80 bg-gold/20 [animation-delay:-9s]" />

    <div className="container relative grid gap-10 pb-16 pt-10 sm:pt-16 lg:grid-cols-12 lg:items-center lg:gap-8 lg:pb-24">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="lg:col-span-7">
        <p className="kicker mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1.5 backdrop-blur">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose" /> Est. {FOUNDED} · Swamimalai, Tamil Nadu
        </p>
        <h1 className="text-balance text-[3.4rem] leading-[0.95] sm:text-7xl lg:text-[6.2rem]">
          Heritage silk,
          <br />
          <span className="italic text-muted-foreground">re‑imagined</span> by <span className="text-sheen">AI</span>.
        </h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Kanchipuram and Banarasi silks, festive lehengas and everyday readymades from our Swamimalai store — now matched to your style by an AI that reads your look.
        </p>
        <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row">
          <Link to="/products" className="btn-primary group !min-h-12 !px-7">
            Explore the collection <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
          <Link to="/ai-stylist" className="btn-outline !min-h-12 !px-7">
            <Sparkles className="h-4 w-4 text-rose" /> Try the AI Stylist
          </Link>
        </div>
        <dl className="mt-10 grid max-w-lg grid-cols-3 divide-x divide-border border-y border-border py-4">
          {[
            { value: `${new Date().getFullYear() - FOUNDED}+`, label: "Years of trust" },
            { value: productCount ? `${productCount}` : "—", label: "Styles online" },
            { value: avgRating ? `${avgRating.toFixed(1)}★` : "—", label: "Avg. rating" },
          ].map((stat) => (
            <div key={stat.label} className="px-3 first:pl-0">
              <dt className="sr-only">{stat.label}</dt>
              <dd className="font-display text-3xl sm:text-4xl">{stat.value}</dd>
              <p className="kicker mt-1 !text-[9px]">{stat.label}</p>
            </div>
          ))}
        </dl>
      </motion.div>

      {/* Bento */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, delay: 0.15 }}
        className="grid grid-cols-2 grid-rows-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-3 sm:h-[560px] lg:col-span-5 lg:h-[620px]"
      >
        <Link to="/products?category=Sarees" className="group relative row-span-2 overflow-hidden rounded-[2rem] max-sm:h-80">
          <SmartImage src={HERO_IMAGES.silk} alt="Paithani silk saree with peacock pallu" className="h-full w-full object-cover group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          <div className="absolute inset-x-4 bottom-4 text-white">
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] opacity-80">The silk edit</p>
            <p className="font-display text-2xl leading-tight">Woven heirlooms</p>
          </div>
        </Link>

        <Link to="/ai-stylist" className="group relative row-span-2 overflow-hidden rounded-[2rem] max-sm:h-80">
          <SmartImage src={HERO_IMAGES.scan} alt="AI Stylist scanning an ivory bridal lehenga" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/70" />
          <div className="pointer-events-none absolute inset-x-0 h-24 animate-scan bg-gradient-to-b from-transparent via-aqua/35 to-transparent">
            <div className="absolute bottom-1/2 h-px w-full bg-aqua shadow-[0_0_18px_2px_hsl(var(--aqua))]" />
          </div>
          {["Ivory", "Mirror work", "Wedding"].map((tag, index) => (
            <span
              key={tag}
              className="absolute rounded-full border border-white/30 bg-black/40 px-2.5 py-1 font-mono text-[10px] text-white backdrop-blur-md animate-float"
              style={{ top: `${18 + index * 17}%`, left: index % 2 ? "auto" : "10%", right: index % 2 ? "10%" : "auto", animationDelay: `${index * -1.4}s` }}
            >
              ◉ {tag}
            </span>
          ))}
          <div className="absolute inset-x-4 bottom-4 flex items-center justify-between text-white">
            <span>
              <span className="block font-mono text-[10px] uppercase tracking-[0.25em] opacity-80">AI Stylist</span>
              <span className="font-display text-2xl leading-tight">Scan your look</span>
            </span>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black transition group-hover:rotate-45">
              <ArrowUpRight className="h-5 w-5" />
            </span>
          </div>
        </Link>

        <div className="surface col-span-2 flex items-center justify-between gap-3 !rounded-[2rem] px-5 py-4 max-sm:py-5">
          {[
            { icon: Truck, title: "Free shipping", text: "on ₹999+" },
            { icon: ShieldCheck, title: "Pay on delivery", text: "Cash · UPI · Card" },
            { icon: RefreshCw, title: "7-day returns", text: "No fuss" },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold">{title}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{text}</span>
              </span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  </section>
);

type RailProps = { products: Product[]; loading: boolean; onQuickView: (product: Product) => void };

const RAIL_ITEM = "w-[68vw] shrink-0 snap-start sm:w-[calc((100%-1rem)/3)] lg:w-[calc((100%-1.5rem)/4)]";

/** Horizontally scrolling row of product cards, shared by the Trending and Mood sections. */
const ProductRail = ({ products, loading, onQuickView }: RailProps) => (
  <div className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-2 scrollbar-hide sm:mx-0 sm:px-0">
    {loading
      ? Array.from({ length: 5 }, (_, index) => (
          <div key={index} className={RAIL_ITEM}>
            <ProductCardSkeleton />
          </div>
        ))
      : products.map((product) => (
          <div key={product.id} className={RAIL_ITEM}>
            <ProductCard product={product} onQuickView={onQuickView} />
          </div>
        ))}
  </div>
);

const TrendingRail = ({ products, loading, onQuickView }: RailProps) => {
  const trending = useMemo(() => products.filter(isTrending), [products]);
  if (!loading && !trending.length) return null;

  return (
    <section className="container pt-16 sm:pt-24">
      <SectionHeader kicker="01 — Trending now" title={<>Fresh off the <span className="italic text-sheen">loom</span></>} action={{ label: "See all new arrivals", to: "/products?sort=new" }} />
      <ProductRail products={trending} loading={loading} onQuickView={onQuickView} />
    </section>
  );
};

const MoodRail = ({ products, loading, onQuickView }: RailProps) => {
  const moods = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((product) => counts.set(product.occasion, (counts.get(product.occasion) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([occasion]) => occasion);
  }, [products]);
  const [mood, setMood] = useState<string | null>(null);
  const activeMood = mood ?? moods[0];
  const items = products.filter((product) => product.occasion === activeMood).slice(0, 10);

  return (
    <section className="container py-16 sm:py-24">
      <SectionHeader kicker="02 — Shop the mood" title={<>Dressed for the <span className="italic text-sheen">moment</span></>} action={activeMood ? { label: `All ${activeMood.toLowerCase()} looks`, to: `/products?occasion=${encodeURIComponent(activeMood)}` } : undefined} />
      <div className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 scrollbar-hide sm:mx-0 sm:px-0" role="tablist">
        {(loading ? ["", "", "", ""] : moods).map((occasion, index) => (
          <button
            key={occasion || index}
            role="tab"
            aria-selected={occasion === activeMood}
            onClick={() => setMood(occasion)}
            className={cn("chip shrink-0 !min-h-11 !px-5 !text-sm", occasion === activeMood && "chip-active", !occasion && "skeleton w-24 border-0")}
          >
            {occasion}
          </button>
        ))}
      </div>
      <ProductRail products={items} loading={loading} onQuickView={onQuickView} />
    </section>
  );
};

/** Spans that always fill the 4-column grid, whatever the number of categories (1–5). */
const bentoSpan = (index: number, count: number) => {
  if (count === 1) return "col-span-2 row-span-2 md:col-span-4";
  if (count === 2) return "col-span-2 row-span-2";
  if (index === 0) return "col-span-2 row-span-2";
  if (count === 3) return "col-span-2";
  if (count === 4 && index === 3) return "col-span-2";
  return "";
};

const CategoryBento = ({ products }: { products: Product[] }) => {
  const categories = useMemo(() => {
    const map = new Map<string, { name: string; count: number; image: string }>();
    [...products]
      .sort((a, b) => b.rating - a.rating)
      .forEach((product) => {
        const entry = map.get(product.category);
        if (entry) entry.count += 1;
        else map.set(product.category, { name: product.category, count: 1, image: product.image });
      });
    return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  }, [products]);

  if (!categories.length) return null;

  return (
    <section className="container py-16 sm:py-24">
      <SectionHeader kicker="03 — Collections" title={<>Every wardrobe, <span className="italic">one atelier</span></>} />
      <div className="grid auto-rows-[180px] grid-cols-2 gap-3 sm:auto-rows-[220px] md:grid-cols-4">
        {categories.map((category, index) => (
          <motion.div key={category.name} {...fadeUp} transition={{ duration: 0.6, delay: index * 0.06 }} className={bentoSpan(index, categories.length)}>
            <Link to={`/products?category=${encodeURIComponent(category.name)}`} className="group relative block h-full overflow-hidden rounded-[2rem]">
              <SmartImage src={category.image} alt={category.name} className="h-full w-full object-cover group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
              <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 text-white">
                <div>
                  <p className="whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.2em] opacity-75">
                    {category.count} {category.count === 1 ? "style" : "styles"}
                  </p>
                  <p className={cn("font-display leading-none", index === 0 ? "text-5xl sm:text-6xl" : "text-3xl")}>{category.name}</p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/40 backdrop-blur transition group-hover:bg-white group-hover:text-black">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
};

const StylistFeature = () => (
  <section className="container py-10">
    <motion.div {...fadeUp} className="relative overflow-hidden rounded-[2.5rem] bg-[hsl(290_35%_6%)] px-6 py-14 text-white sm:px-12 lg:py-20">
      <div className="grid-lines absolute inset-0 opacity-60 [--foreground:0_0%_100%]" />
      <div className="aurora-blob -right-20 -top-20 h-96 w-96 bg-rose/40" />
      <div className="aurora-blob -bottom-24 left-10 h-80 w-80 bg-violet/40 [animation-delay:-7s]" />
      <div className="relative grid items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-white/60">04 — AI Stylist</p>
          <h2 className="mt-4 text-balance text-5xl leading-[0.95] sm:text-6xl">
            Show us your look. <span className="italic text-sheen">We'll style the rest.</span>
          </h2>
          <p className="mt-5 max-w-md text-white/70">
            Our vision model studies the garments and colours in your photo, then hand-picks pieces from our live catalogue — with a reason for every pick.
          </p>
          <Link to="/ai-stylist" className="btn-sheen mt-8 !min-h-12 !px-7">
            <Camera className="h-4 w-4" /> Upload a photo
          </Link>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
          {[
            { icon: Camera, title: "Upload or snap", text: "Any clear outfit photo. It's used only for this analysis — we don't store it." },
            { icon: ScanLine, title: "AI reads your style", text: "Garments, palette and occasion, detected in seconds." },
            { icon: Wand2, title: "Get a curated edit", text: "Picks from our catalogue, filtered by budget and occasion." },
          ].map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="flex gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur">
              <span className="font-mono text-xs text-white/40">0{index + 1}</span>
              <div>
                <p className="flex items-center gap-2 font-semibold">
                  <Icon className="h-4 w-4 text-aqua" /> {title}
                </p>
                <p className="mt-1 text-sm text-white/60">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </motion.div>
  </section>
);

const Heritage = () => (
  <section className="container py-16 sm:py-24">
    <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
      <motion.div {...fadeUp}>
        <p className="kicker mb-4">06 — Our story</p>
        <h2 className="text-balance text-5xl leading-[0.95] sm:text-6xl">
          A family store from the <span className="italic">temple town</span> of Swamimalai.
        </h2>
        <p className="mt-6 max-w-xl leading-relaxed text-muted-foreground">
          Sri Pothys Silks & Readymades opened its doors on North Street, Swamimalai in {FOUNDED}. Today the same family store brings its sarees, lehengas and readymades online — with the care you'd get at the counter.
        </p>
        <a href={STORE.mapsHref} target="_blank" rel="noreferrer" className="surface mt-8 flex max-w-md items-center gap-4 p-4 transition hover:border-foreground/30">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-muted">
            <MapPin className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-semibold">Visit the store</span>
            <span className="block text-muted-foreground">{STORE.address}</span>
          </span>
          <ArrowUpRight className="h-4 w-4 shrink-0" />
        </a>
      </motion.div>
      <ol className="relative space-y-8 border-l border-border pl-8">
        {[
          { year: String(FOUNDED), text: "Sri Pothys opens on North Street, Swamimalai — silks and readymades for the whole family." },
          { year: "Today", text: "Shop online with secure accounts, order tracking and pay-on-delivery." },
          { year: "Now", text: "An AI Stylist and shopping assistant that help you choose like a friend in the store would." },
        ].map((entry) => (
          <motion.li key={entry.year} {...fadeUp} className="relative">
            <span className="absolute -left-[41px] top-1 h-4 w-4 rounded-full border-4 border-background bg-sheen animate-sheen" />
            <p className="font-display text-3xl">{entry.year}</p>
            <p className="mt-1 text-sm text-muted-foreground">{entry.text}</p>
          </motion.li>
        ))}
      </ol>
    </div>
  </section>
);

const Home = () => {
  const { data: products = [], isLoading, isError, refetch } = useProducts();
  const [quickView, setQuickView] = useState<Product | null>(null);

  const avgRating = useMemo(() => {
    const rated = products.filter((product) => product.rating > 0);
    return rated.length ? rated.reduce((sum, product) => sum + product.rating, 0) / rated.length : undefined;
  }, [products]);
  const mostLoved = useMemo(() => [...products].sort((a, b) => b.rating * Math.log(b.reviews + 2) - a.rating * Math.log(a.reviews + 2)).slice(0, 8), [products]);

  return (
    <>
      <Hero productCount={products.length || undefined} avgRating={avgRating} />

      <div className="border-y border-border/60 bg-card/40 py-4 font-display text-2xl italic text-muted-foreground sm:text-3xl">
        <Marquee items={["Kanchipuram silk", "Paithani weaves", "Bridal lehengas", "Everyday kurtis", "Festive kurtas", "Kidswear", "Pay on delivery", "AI-styled looks"]} />
      </div>

      {isError ? (
        <div className="container py-20 text-center">
          <p className="text-muted-foreground">We couldn't load the collection right now.</p>
          <button onClick={() => void refetch()} className="btn-outline mt-4">
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
        </div>
      ) : (
        <>
          <TrendingRail products={products} loading={isLoading} onQuickView={setQuickView} />
          <MoodRail products={products} loading={isLoading} onQuickView={setQuickView} />
          <CategoryBento products={products} />
        </>
      )}

      <StylistFeature />

      {!isError && (
        <section className="container py-16 sm:py-24">
          <SectionHeader kicker="05 — Most loved" title={<>Customer <span className="italic">favourites</span></>} action={{ label: "Shop everything", to: "/products" }} />
          <ProductGrid products={mostLoved} loading={isLoading} onQuickView={setQuickView} />
        </section>
      )}

      <Heritage />
      <QuickViewModal product={quickView} onClose={() => setQuickView(null)} />
    </>
  );
};

export default Home;
