import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, Heart, Plus } from "lucide-react";
import { SmartImage, Stars } from "@/components/ui/primitives";
import { useShopActions } from "@/hooks/useShopActions";
import { isInStock } from "@/services/catalog";
import { cn, discountPercent, formatPrice, trackSpotlight } from "@/lib/utils";
import type { Product } from "@/types";

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
  /** Optional line shown under the name, e.g. the AI Stylist's reason. */
  note?: string;
  className?: string;
}

const ProductCard = ({ product, onQuickView, note, className }: ProductCardProps) => {
  const { addToBag, toggleSaved, isSaved } = useShopActions();
  const [adding, setAdding] = useState(false);
  const saved = isSaved(product.id);
  const discount = discountPercent(product.price, product.originalPrice);
  const inStock = isInStock(product);

  const stop = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const quickAdd = async (event: React.MouseEvent) => {
    stop(event);
    if (product.size.length > 1 && onQuickView) return onQuickView(product);
    setAdding(true);
    await addToBag(product);
    setAdding(false);
  };

  return (
    <Link
      to={`/products/${product.id}`}
      onMouseMove={trackSpotlight}
      className={cn("spotlight group flex h-full flex-col rounded-[1.75rem] p-1.5 transition-colors hover:bg-card/60", className)}
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-[1.4rem] bg-muted">
        <SmartImage
          src={product.image}
          alt={product.name}
          className={cn("h-full w-full object-cover group-hover:scale-[1.06]", !inStock && "grayscale")}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5 font-mono text-[10px] uppercase tracking-wider">
          {!inStock && <span className="rounded-full bg-black/70 px-2.5 py-1 text-white backdrop-blur">Sold out</span>}
          {inStock && product.isNew && <span className="rounded-full bg-white/85 px-2.5 py-1 text-black backdrop-blur">New</span>}
          {inStock && discount > 0 && <span className="rounded-full bg-black/55 px-2.5 py-1 text-white backdrop-blur">−{discount}%</span>}
        </div>

        <button
          type="button"
          onClick={(event) => {
            stop(event);
            void toggleSaved(product);
          }}
          className="absolute right-3 top-3 z-[2] flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition hover:scale-110 hover:bg-black/55"
          aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
          aria-pressed={saved}
        >
          <Heart className={cn("h-[18px] w-[18px]", saved && "fill-rose text-rose")} />
        </button>

        <div className="absolute inset-x-3 bottom-3 z-[2] flex items-center justify-end gap-2 md:translate-y-3 md:opacity-0 md:transition md:duration-300 md:group-hover:translate-y-0 md:group-hover:opacity-100">
          {onQuickView && (
            <button
              type="button"
              onClick={(event) => {
                stop(event);
                onQuickView(product);
              }}
              className="hidden h-10 flex-1 items-center justify-center gap-2 rounded-full bg-white/90 text-xs font-semibold text-black backdrop-blur md:flex"
            >
              <Eye className="h-4 w-4" /> Quick view
            </button>
          )}
          {inStock && (
            <button
              type="button"
              onClick={quickAdd}
              disabled={adding}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-sheen text-white shadow-lg animate-sheen transition hover:scale-105 disabled:opacity-70"
              aria-label={`Add ${product.name} to bag`}
            >
              <Plus className={cn("h-5 w-5", adding && "animate-spin")} />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col px-2 pb-2 pt-3.5">
        <p className="kicker truncate !text-[10px]">
          {product.category} · {product.occasion}
        </p>
        <h3 className="mt-1.5 line-clamp-2 font-sans text-sm font-semibold leading-snug">{product.name}</h3>
        {note && <p className="mt-1.5 line-clamp-2 text-xs text-aqua">✦ {note}</p>}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold">{formatPrice(product.price)}</span>
            {discount > 0 && <span className="text-xs text-muted-foreground line-through">{formatPrice(product.originalPrice)}</span>}
          </div>
          {product.reviews > 0 && (
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Stars value={product.rating} className="[&_svg]:h-3 [&_svg]:w-3" /> {product.rating.toFixed(1)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};

export const ProductCardSkeleton = () => (
  <div className="p-1.5">
    <div className="skeleton aspect-[3/4] !rounded-[1.4rem]" />
    <div className="space-y-2 px-2 pt-4">
      <div className="skeleton h-2.5 w-1/3" />
      <div className="skeleton h-3.5 w-4/5" />
      <div className="skeleton h-4 w-1/4" />
    </div>
  </div>
);

export const ProductGrid = ({
  products,
  loading,
  onQuickView,
  skeletons = 8,
  className,
}: {
  products: Product[];
  loading?: boolean;
  onQuickView?: (product: Product) => void;
  skeletons?: number;
  className?: string;
}) => (
  <div className={cn("grid grid-cols-2 gap-x-2 gap-y-6 sm:gap-x-3 md:grid-cols-3 xl:grid-cols-4", className)}>
    {loading
      ? Array.from({ length: skeletons }, (_, index) => <ProductCardSkeleton key={index} />)
      : products.map((product) => <ProductCard key={product.id} product={product} onQuickView={onQuickView} />)}
  </div>
);

export default ProductCard;
