import { useState } from "react";
import { Heart, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { ProductGrid } from "@/components/ProductCard";
import QuickViewModal from "@/components/QuickViewModal";
import { EmptyState, PageHero } from "@/components/ui/primitives";
import { useWishlist } from "@/context/WishlistContext";
import { formatPrice } from "@/lib/utils";
import type { Product } from "@/types";

const Wishlist = () => {
  const { items, isLoading } = useWishlist();
  const [quickView, setQuickView] = useState<Product | null>(null);
  const total = items.reduce((sum, item) => sum + item.price, 0);

  return (
    <>
      <PageHero
        kicker="Saved"
        title={
          <>
            Your <span className="italic text-sheen">wishlist</span>
          </>
        }
        description={items.length ? `${items.length} saved piece${items.length === 1 ? "" : "s"} · ${formatPrice(total)} in total` : undefined}
      />
      <section className="container py-10">
        {!isLoading && items.length === 0 ? (
          <>
            <EmptyState icon={<Heart className="h-6 w-6" />} title="Nothing saved yet" description="Tap the heart on any piece to keep it here for later." action={{ label: "Explore the collection", to: "/products" }} />
            <div className="mt-4 text-center">
              <Link to="/ai-stylist" className="btn-ghost">
                <Sparkles className="h-4 w-4" /> Let the AI Stylist suggest some
              </Link>
            </div>
          </>
        ) : (
          <ProductGrid products={items} loading={isLoading && items.length === 0} onQuickView={setQuickView} skeletons={4} />
        )}
      </section>
      <QuickViewModal product={quickView} onClose={() => setQuickView(null)} />
    </>
  );
};

export default Wishlist;
