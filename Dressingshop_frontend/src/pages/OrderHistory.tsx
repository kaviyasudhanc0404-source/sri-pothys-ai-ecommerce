import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Package, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHero, SmartImage, Spinner } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/services/api";
import { cn, formatDate, formatPrice, getErrorMessage } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types";

const STEPS: OrderStatus[] = ["Ordered", "Processing", "Shipped", "Delivered"];
const CANCELLABLE: OrderStatus[] = ["Ordered", "Processing"];
const PAYMENT_LABELS: Record<string, string> = { cod: "Cash on delivery", upi: "UPI on delivery", card: "Card on delivery" };

const STATUS_STYLES: Record<OrderStatus, string> = {
  Ordered: "border-aqua/40 text-aqua",
  Processing: "border-gold/40 text-gold",
  Shipped: "border-violet/40 text-violet",
  Delivered: "border-success/40 text-success",
  Cancelled: "border-destructive/40 text-destructive",
};

const Timeline = ({ status }: { status: OrderStatus }) => {
  if (status === "Cancelled") {
    return (
      <p className="flex items-center gap-2 text-sm text-destructive">
        <XCircle className="h-4 w-4" /> This order was cancelled.
      </p>
    );
  }
  const current = STEPS.indexOf(status);
  return (
    <ol className="grid grid-cols-4 gap-1">
      {STEPS.map((step, index) => (
        <li key={step} className="flex flex-col gap-2">
          <span className={cn("h-1.5 rounded-full transition-colors", index <= current ? "bg-sheen" : "bg-muted")} />
          <span className={cn("text-[11px] sm:text-xs", index <= current ? "font-semibold text-foreground" : "text-muted-foreground")}>{step}</span>
        </li>
      ))}
    </ol>
  );
};

const OrderHistory = () => {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);

  const { data: orders = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["orders", token],
    queryFn: async () => (await apiRequest<{ orders: Order[] }>("/orders/user/orders", { token })).orders ?? [],
    enabled: Boolean(token),
  });

  const cancel = async (order: Order) => {
    if (!window.confirm("Cancel this order? This can't be undone.")) return;
    setCancelling(order._id);
    try {
      const data = await apiRequest<{ order: Order }>(`/orders/${order._id}/cancel`, { method: "PUT", token });
      queryClient.setQueryData<Order[]>(["orders", token], (current = []) => current.map((entry) => (entry._id === order._id ? { ...entry, ...data.order } : entry)));
      toast.success("Order cancelled");
    } catch (error) {
      toast.error("Couldn't cancel the order", { description: getErrorMessage(error) });
    } finally {
      setCancelling(null);
    }
  };

  return (
    <>
      <PageHero kicker="Your orders" title={<>Order <span className="italic text-sheen">history</span></>} description={orders.length ? `${orders.length} order${orders.length === 1 ? "" : "s"} placed` : undefined} />
      <section className="container max-w-4xl py-10">
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((key) => (
              <div key={key} className="skeleton h-32 rounded-[1.5rem]" />
            ))}
          </div>
        ) : isError ? (
          <div className="text-center">
            <p className="text-muted-foreground">We couldn't load your orders.</p>
            <button onClick={() => void refetch()} className="btn-outline mt-4">
              <RefreshCw className="h-4 w-4" /> Retry
            </button>
          </div>
        ) : orders.length === 0 ? (
          <EmptyState icon={<Package className="h-6 w-6" />} title="No orders yet" description="When you place an order, you can track it here." action={{ label: "Start shopping", to: "/products" }} />
        ) : (
          <ul className="space-y-4">
            {orders.map((order) => {
              const expanded = open === order._id;
              return (
                <li key={order._id} className="surface overflow-hidden">
                  <button onClick={() => setOpen(expanded ? null : order._id)} className="flex w-full flex-col gap-4 p-5 text-left sm:p-6" aria-expanded={expanded}>
                    <div className="flex w-full flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-sm font-semibold">{order.orderId || order._id.slice(-8).toUpperCase()}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatDate(order.createdAt)} · {order.items.length} item{order.items.length === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={cn("chip !min-h-7", STATUS_STYLES[order.orderStatus])}>{order.orderStatus}</span>
                        <span className="font-semibold">{formatPrice(order.total)}</span>
                        <ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} />
                      </div>
                    </div>
                    <div className="flex -space-x-3">
                      {order.items.slice(0, 5).map((item, index) => (
                        <div key={`${item.productKey}-${index}`} className="relative h-14 w-11 overflow-hidden rounded-lg border-2 border-card">
                          <SmartImage src={item.image} alt={item.name} className="absolute inset-0 h-full w-full object-cover" />
                        </div>
                      ))}
                    </div>
                    <div className="w-full">
                      <Timeline status={order.orderStatus} />
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
                        <div className="space-y-5 border-t border-border p-5 sm:p-6">
                          <ul className="space-y-3">
                            {order.items.map((item, index) => (
                              <li key={`${item.productKey}-${index}`} className="flex items-center gap-3 text-sm">
                                <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg">
                                  <SmartImage src={item.image} alt={item.name} className="absolute inset-0 h-full w-full object-cover" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  {item.productKey ? (
                                    <Link to={`/products/${item.productKey}`} className="line-clamp-1 font-medium hover:underline">
                                      {item.name}
                                    </Link>
                                  ) : (
                                    <p className="line-clamp-1 font-medium">{item.name}</p>
                                  )}
                                  <p className="text-xs text-muted-foreground">
                                    {item.selectedSize && `Size ${item.selectedSize} · `}Qty {item.quantity}
                                  </p>
                                </div>
                                <p className="font-medium">{formatPrice(item.price * item.quantity)}</p>
                              </li>
                            ))}
                          </ul>
                          <div className="grid gap-4 text-sm sm:grid-cols-2">
                            {order.address && (
                              <div>
                                <p className="kicker mb-1.5">Delivering to</p>
                                <p className="text-muted-foreground">
                                  <span className="font-semibold text-foreground">{order.address.name}</span>
                                  <br />
                                  {order.address.address}, {order.address.city}, {order.address.state} – {order.address.pincode}
                                  <br />
                                  {order.address.phone}
                                </p>
                              </div>
                            )}
                            <dl className="space-y-1.5">
                              <p className="kicker mb-1.5">Payment · {PAYMENT_LABELS[order.paymentMethod || "cod"]}</p>
                              {order.subtotal !== undefined && (
                                <div className="flex justify-between">
                                  <dt className="text-muted-foreground">Subtotal</dt>
                                  <dd>{formatPrice(order.subtotal)}</dd>
                                </div>
                              )}
                              {order.shipping !== undefined && (
                                <div className="flex justify-between">
                                  <dt className="text-muted-foreground">Shipping</dt>
                                  <dd>{order.shipping ? formatPrice(order.shipping) : "Free"}</dd>
                                </div>
                              )}
                              <div className="flex justify-between font-semibold">
                                <dt>Total</dt>
                                <dd>{formatPrice(order.total)}</dd>
                              </div>
                            </dl>
                          </div>
                          {CANCELLABLE.includes(order.orderStatus) && (
                            <button onClick={() => void cancel(order)} disabled={cancelling === order._id} className="btn-outline !border-destructive/40 text-destructive">
                              {cancelling === order._id ? <Spinner className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} Cancel order
                            </button>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
};

export default OrderHistory;
