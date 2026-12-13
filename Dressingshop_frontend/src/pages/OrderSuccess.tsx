import { Link, Navigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Check, Package } from "lucide-react";
import { SmartImage } from "@/components/ui/primitives";
import { formatDate, formatPrice } from "@/lib/utils";
import type { Order } from "@/types";

const PAYMENT_LABELS: Record<string, string> = { cod: "Cash on delivery", upi: "UPI on delivery", card: "Card on delivery" };

const OrderSuccess = () => {
  const order = (useLocation().state as { order?: Order } | null)?.order;
  if (!order) return <Navigate to="/orders" replace />;

  const eta = new Date(order.createdAt || Date.now());
  eta.setDate(eta.getDate() + 6);

  return (
    <section className="relative overflow-hidden">
      <div className="grid-lines absolute inset-0" />
      <div className="aurora-blob left-1/2 top-0 h-80 w-80 -translate-x-1/2 bg-success/25" />
      <div className="container relative max-w-2xl py-14 sm:py-20">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 240, damping: 16 }} className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-success text-white shadow-[0_0_60px_hsl(var(--success)/0.5)]">
          <Check className="h-10 w-10" strokeWidth={2.5} />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="text-center">
          <p className="kicker mt-8">Order confirmed</p>
          <h1 className="mt-3 text-5xl leading-none sm:text-6xl">
            Thank you<span className="italic text-sheen">!</span>
          </h1>
          <p className="mx-auto mt-4 max-w-md text-muted-foreground">We've received your order and will call or message you if we need anything before it ships.</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="surface-strong mt-10 p-6">
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div>
              <p className="kicker">Order</p>
              <p className="mt-1 font-mono font-semibold">{order.orderId || order._id.slice(-8).toUpperCase()}</p>
            </div>
            <div>
              <p className="kicker">Total</p>
              <p className="mt-1 font-semibold">{formatPrice(order.total)}</p>
            </div>
            <div>
              <p className="kicker">Expected by</p>
              <p className="mt-1 font-semibold">{formatDate(eta.toISOString())}</p>
            </div>
          </div>
          <ul className="mt-6 space-y-3 border-t border-border pt-5">
            {order.items.map((item, index) => (
              <li key={`${item.productKey}-${index}`} className="flex items-center gap-3 text-sm">
                <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg">
                  <SmartImage src={item.image} alt={item.name} className="absolute inset-0 h-full w-full object-cover" />
                </div>
                <p className="min-w-0 flex-1 truncate">
                  {item.name} <span className="text-muted-foreground">× {item.quantity}</span>
                </p>
                <p className="font-medium">{formatPrice(item.price * item.quantity)}</p>
              </li>
            ))}
          </ul>
          {order.address && (
            <p className="mt-5 border-t border-border pt-5 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{order.address.name}</span> · {order.address.address}, {order.address.city}, {order.address.state} – {order.address.pincode}
              <br />
              {PAYMENT_LABELS[order.paymentMethod || "cod"]}
            </p>
          )}
        </motion.div>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/orders" className="btn-primary">
            <Package className="h-4 w-4" /> Track my orders
          </Link>
          <Link to="/products" className="btn-outline">
            Continue shopping <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default OrderSuccess;
