import { useCallback, useEffect, useMemo, useState, type ElementType, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Boxes,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Logo, SmartImage, Spinner } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { PRODUCTS_KEY } from "@/hooks/useCatalog";
import { apiRequest } from "@/services/api";
import { cn, formatDate, formatPrice, getErrorMessage } from "@/lib/utils";
import type { OrderStatus, User } from "@/types";

/* ---------------------------------- Types --------------------------------- */

type TabId = "overview" | "products" | "orders" | "customers" | "analytics" | "settings";

type Dashboard = {
  stats: { totalRevenue: number; orders: number; customers: number; products: number; activeCustomers?: number };
  monthlyRevenue: Array<{ month: string; revenue: number }>;
  recentOrders: Array<{ id: string; _id: string; customer: string; amount: number; status: OrderStatus; date: string }>;
};

type Analytics = {
  overview: { totalRevenue: number; averageOrderValue: number; totalOrders: number; totalProducts: number; totalCustomers: number };
  orderStatusBreakdown: Record<string, number>;
  categoryBreakdown: Record<string, number>;
  topProducts: Array<{ name: string; quantity: number; revenue: number }>;
};

type AdminProduct = {
  _id: string;
  name: string;
  price: number;
  originalPrice: number;
  image: string;
  category: string;
  occasion: string;
  color: string;
  size: string[];
  rating: number;
  reviews: number;
  description?: string;
  badge?: string;
  stock?: number;
  sku?: string;
  isNew?: boolean;
};

type AdminOrder = {
  _id: string;
  orderId?: string;
  orderStatus: OrderStatus;
  paymentMethod?: string;
  createdAt: string;
  total: number;
  items?: Array<{ name: string; quantity: number }>;
  address?: { city?: string; state?: string };
  userId?: { firstName: string; lastName: string; email?: string; phone?: string } | null;
};

type AdminUser = {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: "user" | "admin";
  isActive?: boolean;
  ordersCount?: number;
  totalSpent?: number;
};

type ProductForm = {
  name: string;
  price: string;
  originalPrice: string;
  image: string;
  category: string;
  occasion: string;
  color: string;
  size: string;
  stock: string;
  sku: string;
  badge: string;
  description: string;
  isNew: boolean;
};

const TABS: Array<{ id: TabId; label: string; icon: ElementType }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "products", label: "Products", icon: ShoppingBag },
  { id: "orders", label: "Orders", icon: Package },
  { id: "customers", label: "Customers", icon: Users },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

const ORDER_STATUSES: OrderStatus[] = ["Ordered", "Processing", "Shipped", "Delivered", "Cancelled"];

const STATUS_STYLES: Record<string, string> = {
  Ordered: "border-aqua/40 text-aqua",
  Processing: "border-gold/40 text-gold",
  Shipped: "border-violet/40 text-violet",
  Delivered: "border-success/40 text-success",
  Cancelled: "border-destructive/40 text-destructive",
};

const EMPTY_FORM: ProductForm = {
  name: "",
  price: "",
  originalPrice: "",
  image: "",
  category: "Sarees",
  occasion: "Wedding",
  color: "",
  size: "Free Size",
  stock: "100",
  sku: "",
  badge: "",
  description: "",
  isNew: true,
};

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const PAYMENT_LABELS: Record<string, string> = { cod: "Cash", upi: "UPI", card: "Card" };

/* ------------------------------- Small pieces ------------------------------ */

const StatusChip = ({ status }: { status: string }) => <span className={cn("chip !min-h-7 whitespace-nowrap", STATUS_STYLES[status])}>{status}</span>;

const Panel = ({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cn("surface overflow-hidden", className)}>
    {title && (
      <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
        <h3 className="text-2xl">{title}</h3>
        {action}
      </div>
    )}
    {children}
  </section>
);

const StatTile = ({ label, value, hint, icon: Icon }: { label: string; value: string; hint?: string; icon: ElementType }) => (
  <div className="surface relative overflow-hidden p-4 sm:p-5">
    <div className="flex items-center justify-between">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted">
        <Icon className="h-4 w-4" />
      </span>
    </div>
    <p className="mt-3 truncate text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">{value}</p>
    {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
  </div>
);

/** Single-series column chart: one hue, ≤24px columns, 4px rounded caps, hairline grid, hover tooltip, sr-only table. */
const RevenueChart = ({ data }: { data: Dashboard["monthlyRevenue"] }) => {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data.map((entry) => entry.revenue), 0);
  const step = max > 0 ? Math.pow(10, Math.floor(Math.log10(max))) : 1000;
  const top = max > 0 ? Math.ceil(max / step) * step : 1000;
  const ticks = [top, top / 2, 0];
  const total = data.reduce((sum, entry) => sum + entry.revenue, 0);

  return (
    <div className="px-5 pb-5">
      <p className="text-xs text-muted-foreground">
        Revenue by month, last 12 months, excluding cancelled orders · {formatPrice(total)} total
      </p>
      <div className="mt-5 flex gap-3">
        <div className="flex h-52 flex-col justify-between pb-6 text-right text-[10px] tabular-nums text-muted-foreground" aria-hidden>
          {ticks.map((tick) => (
            <span key={tick} className="-translate-y-1/2 first:translate-y-0 last:translate-y-1/2">
              ₹{compact.format(tick)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[calc(100%-1.5rem)]" aria-hidden>
            {ticks.map((tick, index) => (
              <div key={tick} className="absolute inset-x-0 h-px bg-border/70" style={{ top: `${(index / (ticks.length - 1)) * 100}%` }} />
            ))}
          </div>
          <div className="relative flex h-52 items-stretch gap-0.5" aria-hidden>
            {data.map((entry, index) => (
              <div
                key={`${entry.month}-${index}`}
                className="group relative flex flex-1 flex-col items-center"
                onMouseEnter={() => setHover(index)}
                onMouseLeave={() => setHover(null)}
              >
                <div className="flex w-full flex-1 items-end justify-center">
                  <div
                    className={cn("w-full max-w-6 rounded-t-[4px] bg-gold transition-opacity", hover !== null && hover !== index && "opacity-40")}
                    style={{ height: `${entry.revenue > 0 ? Math.max(2, (entry.revenue / top) * 100) : 0}%` }}
                  />
                </div>
                <span className="mt-2 h-4 text-[10px] text-muted-foreground">{entry.month}</span>
                {hover === index && (
                  <div className="absolute bottom-[calc(100%-1rem)] left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs shadow-lg">
                    <p className="text-muted-foreground">{entry.month}</p>
                    <p className="font-semibold tabular-nums">{formatPrice(entry.revenue)}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <table className="sr-only">
        <caption>Monthly revenue</caption>
        <thead>
          <tr>
            <th>Month</th>
            <th>Revenue</th>
          </tr>
        </thead>
        <tbody>
          {data.map((entry, index) => (
            <tr key={`${entry.month}-row-${index}`}>
              <td>{entry.month}</td>
              <td>{formatPrice(entry.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/** Horizontal single-hue bars with the row name on the left and one value at the tip. */
const BarList = ({ rows, format = (value: number) => value.toLocaleString("en-IN"), empty }: { rows: Array<{ label: string; value: number }>; format?: (value: number) => string; empty: string }) => {
  const max = Math.max(1, ...rows.map((row) => row.value));
  if (!rows.length) return <p className="px-5 pb-5 text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-3 px-5 pb-5">
      {rows.map((row) => (
        <li key={row.label} className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 text-sm" title={`${row.label}: ${format(row.value)}`}>
          <span className="truncate text-muted-foreground">{row.label}</span>
          <span className="flex items-center gap-2">
            <span className="h-3 rounded-r-[4px] bg-gold" style={{ width: `${Math.max(2, (row.value / max) * 85)}%` }} />
            <span className="shrink-0 font-semibold tabular-nums">{format(row.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
};

/* --------------------------------- Admin ---------------------------------- */

const Admin = () => {
  const { token, user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [customers, setCustomers] = useState<AdminUser[]>([]);

  const [productQuery, setProductQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState<OrderStatus | "">("");
  const [orderQuery, setOrderQuery] = useState("");
  const [editor, setEditor] = useState<{ id: string | null; form: ProductForm } | null>(null);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({ firstName: user?.firstName || "", lastName: user?.lastName || "", phone: user?.phone || "" });

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const results = await Promise.allSettled([
      apiRequest<Dashboard>("/admin/dashboard", { token }),
      apiRequest<Analytics>("/admin/analytics", { token }),
      apiRequest<{ products: AdminProduct[] }>("/products"),
      apiRequest<{ orders: AdminOrder[] }>("/orders", { token }),
      apiRequest<{ users: AdminUser[] }>("/admin/users", { token }),
    ]);
    const [d, a, p, o, c] = results;
    if (d.status === "fulfilled") setDashboard(d.value);
    if (a.status === "fulfilled") setAnalytics(a.value);
    if (p.status === "fulfilled") setProducts(p.value.products ?? []);
    if (o.status === "fulfilled") setOrders(o.value.orders ?? []);
    if (c.status === "fulfilled") setCustomers(c.value.users ?? []);
    const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
    if (failed) toast.error("Some admin data didn't load", { description: getErrorMessage(failed.reason) });
    setLoading(false);
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const refreshCatalog = () => queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY });

  /* ------------------------------ Actions ------------------------------ */

  const openEditor = (product?: AdminProduct) =>
    setEditor({
      id: product?._id ?? null,
      form: product
        ? {
            name: product.name,
            price: String(product.price),
            originalPrice: String(product.originalPrice),
            image: product.image,
            category: product.category,
            occasion: product.occasion,
            color: product.color,
            size: (product.size || []).join(", "),
            stock: String(product.stock ?? ""),
            sku: product.sku || "",
            badge: product.badge || "",
            description: product.description || "",
            isNew: Boolean(product.isNew),
          }
        : EMPTY_FORM,
    });

  const saveProduct = async (event: FormEvent) => {
    event.preventDefault();
    if (!editor) return;
    const { form, id } = editor;
    const price = Number(form.price);
    if (!form.name.trim() || !form.image.trim() || !form.category.trim() || !form.occasion.trim() || !form.color.trim()) {
      return toast.error("Name, image, category, occasion and colour are required");
    }
    if (!(price > 0)) return toast.error("Price must be greater than zero");
    if (!/^(https:\/\/|\/)\S+$/i.test(form.image.trim())) return toast.error("Image must be an https:// link or a /images/… path");
    setSaving(true);
    try {
      const body = {
        ...form,
        price,
        originalPrice: Number(form.originalPrice) || price,
        stock: form.stock === "" ? undefined : Number(form.stock),
        size: form.size.split(",").map((value) => value.trim()).filter(Boolean),
      };
      await apiRequest(id ? `/products/${id}` : "/products", { method: id ? "PUT" : "POST", token, body });
      toast.success(id ? "Product updated" : "Product created");
      setEditor(null);
      void refreshCatalog();
      await loadAll();
    } catch (error) {
      toast.error("Couldn't save the product", { description: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const removeProduct = async (product: AdminProduct) => {
    if (!window.confirm(`Delete "${product.name}"? This can't be undone.`)) return;
    try {
      await apiRequest(`/products/${product._id}`, { method: "DELETE", token });
      toast.success("Product deleted");
      setProducts((current) => current.filter((entry) => entry._id !== product._id));
      void refreshCatalog();
    } catch (error) {
      toast.error("Couldn't delete the product", { description: getErrorMessage(error) });
    }
  };

  const updateOrderStatus = async (order: AdminOrder, status: OrderStatus) => {
    if (status === order.orderStatus) return;
    if (status === "Cancelled" && !window.confirm("Cancel this order? Stock will be returned to inventory.")) return;
    try {
      await apiRequest(`/orders/${order._id}/status`, { method: "PUT", token, body: { status } });
      setOrders((current) => current.map((entry) => (entry._id === order._id ? { ...entry, orderStatus: status } : entry)));
      toast.success(`Order marked ${status}`);
    } catch (error) {
      toast.error("Couldn't update the order", { description: getErrorMessage(error) });
    }
  };

  const updateCustomer = async (customer: AdminUser, payload: Partial<Pick<AdminUser, "role" | "isActive">>) => {
    try {
      await apiRequest(`/admin/users/${customer._id}`, { method: "PUT", token, body: payload });
      setCustomers((current) => current.map((entry) => (entry._id === customer._id ? { ...entry, ...payload } : entry)));
      toast.success("Customer updated");
    } catch (error) {
      toast.error("Couldn't update the customer", { description: getErrorMessage(error) });
    }
  };

  const removeCustomer = async (customer: AdminUser) => {
    if (!window.confirm(`Delete ${customer.firstName} ${customer.lastName}'s account? This can't be undone.`)) return;
    try {
      await apiRequest(`/admin/users/${customer._id}`, { method: "DELETE", token });
      setCustomers((current) => current.filter((entry) => entry._id !== customer._id));
      toast.success("Customer deleted");
    } catch (error) {
      toast.error("Couldn't delete the customer", { description: getErrorMessage(error) });
    }
  };

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const data = await apiRequest<{ user: User }>("/auth/profile", { method: "PUT", token, body: settings });
      updateUser(data.user);
      toast.success("Profile saved");
    } catch (error) {
      toast.error("Couldn't save your profile", { description: getErrorMessage(error) });
    }
  };

  const signOut = () => {
    logout();
    navigate("/login");
  };

  /* ------------------------------ Derived ------------------------------ */

  const filteredProducts = useMemo(() => {
    const query = productQuery.trim().toLowerCase();
    if (!query) return products;
    return products.filter((product) => `${product.name} ${product.category} ${product.sku} ${product.color}`.toLowerCase().includes(query));
  }, [productQuery, products]);

  const filteredOrders = useMemo(() => {
    const query = orderQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (orderFilter && order.orderStatus !== orderFilter) return false;
      if (!query) return true;
      const customer = order.userId ? `${order.userId.firstName} ${order.userId.lastName} ${order.userId.email}` : "";
      return `${order.orderId} ${customer}`.toLowerCase().includes(query);
    });
  }, [orderFilter, orderQuery, orders]);

  const lowStock = products.filter((product) => typeof product.stock === "number" && product.stock <= 5);
  const pendingOrders = orders.filter((order) => order.orderStatus === "Ordered" || order.orderStatus === "Processing").length;

  const statusRows = ORDER_STATUSES.map((status) => ({ label: status, value: Number(analytics?.orderStatusBreakdown?.[status] || 0) })).filter((row) => row.value > 0);
  const categoryRows = Object.entries(analytics?.categoryBreakdown || {})
    .map(([label, value]) => ({ label, value: Number(value) }))
    .sort((a, b) => b.value - a.value);
  const topRows = (analytics?.topProducts || []).map((product) => ({ label: product.name, value: Number(product.revenue || 0) }));

  const current = TABS.find((entry) => entry.id === tab)!;

  /* -------------------------------- View -------------------------------- */

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-svh flex-col border-r border-border bg-card/60 p-4 backdrop-blur lg:flex">
        <div className="px-2 py-2">
          <Logo />
        </div>
        <p className="kicker mt-6 px-3">Admin</p>
        <nav className="mt-3 space-y-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)} className={cn("relative flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition", tab === id ? "text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
              {tab === id && <motion.span layoutId="admin-tab" className="absolute inset-0 rounded-2xl bg-muted" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              <Icon className="relative h-4 w-4" />
              <span className="relative">{label}</span>
              {id === "orders" && pendingOrders > 0 && <span className="relative ml-auto rounded-full bg-foreground px-2 py-0.5 font-mono text-[10px] text-background">{pendingOrders}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-auto space-y-1 border-t border-border pt-4">
          <Link to="/" className="btn-ghost w-full !justify-start">
            <Store className="h-4 w-4" /> View store
          </Link>
          <button onClick={signOut} className="btn-ghost w-full !justify-start text-destructive">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="lg:hidden">
                <Logo compact />
              </div>
              <div className="min-w-0">
                <p className="kicker hidden sm:block">Admin · {user?.firstName}</p>
                <h1 className="truncate text-2xl leading-tight sm:text-3xl">{current.label}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => void loadAll()} className="btn-icon" aria-label="Refresh data" disabled={loading}>
                <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              </button>
              <Link to="/" className="btn-icon lg:hidden" aria-label="View store">
                <Store className="h-4 w-4" />
              </Link>
              <button onClick={signOut} className="btn-icon lg:hidden" aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-4 pb-3 scrollbar-hide lg:hidden">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setTab(id)} className={cn("chip shrink-0", tab === id && "chip-active")}>
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </nav>
        </header>

        <main className="space-y-6 p-4 sm:p-6 lg:p-8">
          {loading && !dashboard ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              {[0, 1, 2, 3].map((key) => (
                <div key={key} className="skeleton h-32 rounded-[1.5rem]" />
              ))}
            </div>
          ) : (
            <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              {tab === "overview" && (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                    <StatTile label="Revenue" value={formatPrice(dashboard?.stats.totalRevenue || 0)} hint="All time, excluding cancelled" icon={IndianRupee} />
                    <StatTile label="Orders" value={(dashboard?.stats.orders || 0).toLocaleString("en-IN")} hint={`${pendingOrders} waiting to ship`} icon={Package} />
                    <StatTile label="Customers" value={(dashboard?.stats.customers || 0).toLocaleString("en-IN")} hint={dashboard?.stats.activeCustomers !== undefined ? `${dashboard.stats.activeCustomers} active account${dashboard.stats.activeCustomers === 1 ? "" : "s"}` : undefined} icon={Users} />
                    <StatTile label="Products" value={(dashboard?.stats.products || 0).toLocaleString("en-IN")} hint={lowStock.length ? `${lowStock.length} low on stock` : "Stock looks healthy"} icon={Boxes} />
                  </div>
                  <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
                    <Panel title="Revenue">
                      <RevenueChart data={dashboard?.monthlyRevenue ?? []} />
                    </Panel>
                    <Panel
                      title="Recent orders"
                      action={
                        <button onClick={() => setTab("orders")} className="text-xs font-semibold hover:underline">
                          View all
                        </button>
                      }
                    >
                      <ul className="divide-y divide-border px-5 pb-3">
                        {(dashboard?.recentOrders ?? []).map((order) => (
                          <li key={order._id} className="flex items-center justify-between gap-3 py-3 text-sm">
                            <div className="min-w-0">
                              <p className="truncate font-medium">{order.customer}</p>
                              <p className="font-mono text-[11px] text-muted-foreground">
                                {order.id} · {formatDate(order.date)}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-semibold tabular-nums">{formatPrice(order.amount)}</span>
                              <StatusChip status={order.status} />
                            </div>
                          </li>
                        ))}
                        {!dashboard?.recentOrders?.length && <li className="py-6 text-sm text-muted-foreground">No orders yet.</li>}
                      </ul>
                    </Panel>
                  </div>
                  {lowStock.length > 0 && (
                    <Panel title="Low stock">
                      <ul className="grid gap-3 px-5 pb-5 sm:grid-cols-2 xl:grid-cols-3">
                        {lowStock.map((product) => (
                          <li key={product._id} className="flex items-center gap-3 rounded-2xl border border-border p-3 text-sm">
                            <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg">
                              <SmartImage src={product.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
                            </div>
                            <p className="min-w-0 flex-1 truncate">{product.name}</p>
                            <span className={cn("chip !min-h-7", product.stock === 0 ? "border-destructive/40 text-destructive" : "border-gold/40 text-gold")}>{product.stock === 0 ? "Sold out" : `${product.stock} left`}</span>
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  )}
                </>
              )}

              {tab === "products" && (
                <>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <label className="field-focus flex h-12 flex-1 items-center gap-2 rounded-full border border-border bg-card px-4">
                      <Search className="h-4 w-4 text-muted-foreground" />
                      <input value={productQuery} onChange={(event) => setProductQuery(event.target.value)} placeholder={`Search ${products.length} products`} className="flex-1 bg-transparent text-sm outline-none" aria-label="Search products" />
                    </label>
                    <button onClick={() => openEditor()} className="btn-sheen">
                      <Plus className="h-4 w-4" /> New product
                    </button>
                  </div>
                  <Panel>
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full min-w-[720px] text-sm">
                        <thead>
                          <tr className="border-b border-border text-left text-xs text-muted-foreground">
                            <th className="px-5 py-3 font-medium">Product</th>
                            <th className="px-5 py-3 font-medium">Category</th>
                            <th className="px-5 py-3 text-right font-medium">Price</th>
                            <th className="px-5 py-3 text-right font-medium">Stock</th>
                            <th className="px-5 py-3 text-right font-medium">Rating</th>
                            <th className="px-5 py-3" />
                          </tr>
                        </thead>
                        <tbody>
                          {filteredProducts.map((product) => (
                            <tr key={product._id} className="border-b border-border/60 last:border-0 hover:bg-muted/40">
                              <td className="px-5 py-3">
                                <div className="flex items-center gap-3">
                                  <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg">
                                    <SmartImage src={product.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="max-w-[260px] truncate font-medium">{product.name}</p>
                                    <p className="font-mono text-[11px] text-muted-foreground">{product.sku || "—"}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-3 text-muted-foreground">
                                {product.category} · {product.occasion}
                              </td>
                              <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatPrice(product.price)}</td>
                              <td className={cn("px-5 py-3 text-right tabular-nums", typeof product.stock === "number" && product.stock <= 5 && "font-semibold text-destructive")}>{product.stock ?? "—"}</td>
                              <td className="px-5 py-3 text-right tabular-nums text-muted-foreground">
                                {product.reviews ? `${product.rating.toFixed(1)} (${product.reviews})` : "—"}
                              </td>
                              <td className="px-5 py-3">
                                <div className="flex justify-end gap-1">
                                  <button onClick={() => openEditor(product)} className="btn-icon !h-9 !w-9 border-0" aria-label={`Edit ${product.name}`}>
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button onClick={() => void removeProduct(product)} className="btn-icon !h-9 !w-9 border-0 text-destructive" aria-label={`Delete ${product.name}`}>
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <ul className="divide-y divide-border md:hidden">
                      {filteredProducts.map((product) => (
                        <li key={product._id} className="flex gap-3 p-4">
                          <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl">
                            <SmartImage src={product.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">{product.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {product.category} · Stock {product.stock ?? "—"}
                            </p>
                            <p className="mt-1 font-semibold">{formatPrice(product.price)}</p>
                          </div>
                          <div className="flex flex-col gap-1">
                            <button onClick={() => openEditor(product)} className="btn-icon !h-9 !w-9" aria-label={`Edit ${product.name}`}>
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={() => void removeProduct(product)} className="btn-icon !h-9 !w-9 text-destructive" aria-label={`Delete ${product.name}`}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                    {!filteredProducts.length && <p className="p-6 text-center text-sm text-muted-foreground">No products match.</p>}
                  </Panel>
                </>
              )}

              {tab === "orders" && (
                <>
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <label className="field-focus flex h-12 flex-1 items-center gap-2 rounded-full border border-border bg-card px-4">
                      <Search className="h-4 w-4 text-muted-foreground" />
                      <input value={orderQuery} onChange={(event) => setOrderQuery(event.target.value)} placeholder="Search by order ID, name or email" className="flex-1 bg-transparent text-sm outline-none" aria-label="Search orders" />
                    </label>
                    <div className="flex gap-2 overflow-x-auto scrollbar-hide">
                      {(["", ...ORDER_STATUSES] as Array<OrderStatus | "">).map((status) => (
                        <button key={status || "all"} onClick={() => setOrderFilter(status)} className={cn("chip shrink-0", orderFilter === status && "chip-active")}>
                          {status || "All"} <span className="font-mono text-[10px] opacity-60">{status ? orders.filter((order) => order.orderStatus === status).length : orders.length}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <Panel>
                    <ul className="divide-y divide-border">
                      {filteredOrders.map((order) => (
                        <li key={order._id} className="grid gap-3 p-4 sm:p-5 md:grid-cols-[1.2fr_1.4fr_auto_auto] md:items-center">
                          <div className="min-w-0">
                            <p className="font-mono text-sm font-semibold">{order.orderId || order._id.slice(-8).toUpperCase()}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatDate(order.createdAt)} · {PAYMENT_LABELS[order.paymentMethod || "cod"] || "Cash"} on delivery
                            </p>
                          </div>
                          <div className="min-w-0 text-sm">
                            <p className="truncate font-medium">{order.userId ? `${order.userId.firstName} ${order.userId.lastName}` : "Deleted account"}</p>
                            <p className="truncate text-xs text-muted-foreground">{(order.items || []).map((item) => `${item.name} ×${item.quantity}`).join(", ")}</p>
                          </div>
                          <p className="font-semibold tabular-nums md:text-right">{formatPrice(order.total)}</p>
                          <select value={order.orderStatus} onChange={(event) => void updateOrderStatus(order, event.target.value as OrderStatus)} className={cn("input !h-10 !w-auto !rounded-full text-xs font-semibold", STATUS_STYLES[order.orderStatus])} aria-label="Order status">
                            {ORDER_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </li>
                      ))}
                      {!filteredOrders.length && <li className="p-6 text-center text-sm text-muted-foreground">No orders match.</li>}
                    </ul>
                  </Panel>
                </>
              )}

              {tab === "customers" && (
                <Panel>
                  <ul className="divide-y divide-border">
                    {customers.map((customer) => {
                      const self = customer._id === user?.id;
                      const disabled = customer.isActive === false;
                      return (
                        <li key={customer._id} className="grid gap-3 p-4 sm:p-5 md:grid-cols-[1.5fr_auto_auto_auto] md:items-center">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                              {customer.firstName.charAt(0)}
                              {customer.lastName.charAt(0)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {customer.firstName} {customer.lastName} {self && <span className="text-xs text-muted-foreground">(you)</span>}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {customer.email}
                                {customer.phone && ` · ${customer.phone}`}
                              </p>
                            </div>
                          </div>
                          <p className="text-sm text-muted-foreground md:text-right">
                            <span className="font-semibold text-foreground tabular-nums">{customer.ordersCount || 0}</span> orders · <span className="font-semibold text-foreground tabular-nums">{formatPrice(customer.totalSpent || 0)}</span>
                          </p>
                          <select value={customer.role} disabled={self} onChange={(event) => void updateCustomer(customer, { role: event.target.value as AdminUser["role"] })} className="input !h-10 !w-auto !rounded-full text-xs" aria-label="Role">
                            <option value="user">Customer</option>
                            <option value="admin">Admin</option>
                          </select>
                          <div className="flex items-center gap-2">
                            <button onClick={() => void updateCustomer(customer, { isActive: disabled })} disabled={self} className={cn("chip", disabled ? "border-destructive/40 text-destructive" : "border-success/40 text-success")}>
                              {disabled ? "Disabled" : "Active"}
                            </button>
                            {!self && (
                              <button onClick={() => void removeCustomer(customer)} className="btn-icon !h-9 !w-9 border-0 text-destructive" aria-label={`Delete ${customer.firstName}`}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                    {!customers.length && <li className="p-6 text-center text-sm text-muted-foreground">No customers yet.</li>}
                  </ul>
                </Panel>
              )}

              {tab === "analytics" && (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                    <StatTile label="Average order value" value={formatPrice(Math.round(analytics?.overview.averageOrderValue || 0))} icon={IndianRupee} />
                    <StatTile label="Total orders" value={(analytics?.overview.totalOrders || 0).toLocaleString("en-IN")} icon={Package} />
                    <StatTile label="Customers" value={(analytics?.overview.totalCustomers || 0).toLocaleString("en-IN")} icon={Users} />
                    <StatTile
                      label="Orders per customer"
                      value={analytics?.overview.totalCustomers ? (analytics.overview.totalOrders / analytics.overview.totalCustomers).toFixed(1) : "0.0"}
                      icon={BarChart3}
                    />
                  </div>
                  <div className="grid gap-6 xl:grid-cols-2">
                    <Panel title="Orders by status">
                      <p className="px-5 pb-4 text-xs text-muted-foreground">Number of orders in each status</p>
                      <BarList rows={statusRows} empty="No orders yet." />
                    </Panel>
                    <Panel title="Products by category">
                      <p className="px-5 pb-4 text-xs text-muted-foreground">Number of products listed in each category</p>
                      <BarList rows={categoryRows} empty="No products yet." />
                    </Panel>
                  </div>
                  <Panel title="Top sellers">
                    <p className="px-5 pb-4 text-xs text-muted-foreground">Revenue by product, excluding cancelled orders</p>
                    <BarList rows={topRows} format={formatPrice} empty="No sales yet." />
                  </Panel>
                </>
              )}

              {tab === "settings" && (
                <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
                  <Panel title="Your profile">
                    <form onSubmit={saveSettings} className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="admin-first" className="label">First name</label>
                        <input id="admin-first" value={settings.firstName} onChange={(event) => setSettings((value) => ({ ...value, firstName: event.target.value }))} className="input" />
                      </div>
                      <div>
                        <label htmlFor="admin-last" className="label">Last name</label>
                        <input id="admin-last" value={settings.lastName} onChange={(event) => setSettings((value) => ({ ...value, lastName: event.target.value }))} className="input" />
                      </div>
                      <div>
                        <label htmlFor="admin-phone" className="label">Phone</label>
                        <input id="admin-phone" value={settings.phone} onChange={(event) => setSettings((value) => ({ ...value, phone: event.target.value }))} className="input" />
                      </div>
                      <div>
                        <label htmlFor="admin-email" className="label">Email</label>
                        <input id="admin-email" value={user?.email || ""} disabled className="input opacity-60" />
                      </div>
                      <div className="sm:col-span-2">
                        <button type="submit" className="btn-primary">Save profile</button>
                      </div>
                    </form>
                  </Panel>
                  <Panel title="Store at a glance">
                    <dl className="space-y-3 px-5 pb-5 text-sm">
                      {[
                        ["Products", dashboard?.stats.products ?? 0],
                        ["Customers", dashboard?.stats.customers ?? 0],
                        ["Orders", dashboard?.stats.orders ?? 0],
                        ["Revenue", formatPrice(dashboard?.stats.totalRevenue ?? 0)],
                      ].map(([label, value]) => (
                        <div key={label} className="flex justify-between border-b border-border/60 pb-3 last:border-0">
                          <dt className="text-muted-foreground">{label}</dt>
                          <dd className="font-semibold tabular-nums">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </Panel>
                </div>
              )}
            </motion.div>
          )}
        </main>
      </div>

      {/* Product editor drawer */}
      <AnimatePresence>
        {editor && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditor(null)} className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm" />
            <motion.form
              onSubmit={saveProduct}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 32 }}
              className="surface-strong fixed inset-y-2 right-2 z-[71] flex w-[min(560px,calc(100vw-1rem))] flex-col overflow-hidden"
              aria-label={editor.id ? "Edit product" : "New product"}
            >
              <div className="flex items-center justify-between border-b border-border px-6 py-4">
                <h2 className="text-3xl">{editor.id ? "Edit product" : "New product"}</h2>
                <button type="button" onClick={() => setEditor(null)} className="btn-icon" aria-label="Close">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto p-6">
                <div className="flex gap-4">
                  <div className="relative h-32 w-24 shrink-0 overflow-hidden rounded-2xl border border-border bg-muted">
                    {editor.form.image ? <SmartImage key={editor.form.image} src={editor.form.image} alt="Preview" className="absolute inset-0 h-full w-full object-cover" /> : <span className="absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground">Preview</span>}
                  </div>
                  <div className="flex-1 space-y-3">
                    <div>
                      <label htmlFor="p-name" className="label">Name</label>
                      <input id="p-name" value={editor.form.name} onChange={(event) => setEditor((value) => value && { ...value, form: { ...value.form, name: event.target.value } })} className="input" required />
                    </div>
                    <div>
                      <label htmlFor="p-image" className="label">Image URL</label>
                      <input id="p-image" type="text" inputMode="url" value={editor.form.image} onChange={(event) => setEditor((value) => value && { ...value, form: { ...value.form, image: event.target.value } })} placeholder="https://… or /images/catalog/…" className="input" aria-describedby="p-image-hint" required />
                      <p id="p-image-hint" className="mt-1 text-xs text-muted-foreground">A direct image link (https://…) or a photo hosted with the store (/images/…).</p>
                    </div>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {(
                    [
                      ["price", "Price (₹)", "number"],
                      ["originalPrice", "MRP (₹)", "number"],
                      ["category", "Category", "text"],
                      ["occasion", "Occasion", "text"],
                      ["color", "Colour", "text"],
                      ["stock", "Stock", "number"],
                      ["sku", "SKU (auto if empty)", "text"],
                      ["badge", "Badge (optional)", "text"],
                    ] as Array<[keyof ProductForm, string, string]>
                  ).map(([key, label, type]) => (
                    <div key={key}>
                      <label htmlFor={`p-${key}`} className="label">{label}</label>
                      <input
                        id={`p-${key}`}
                        type={type}
                        min={type === "number" ? 0 : undefined}
                        value={String(editor.form[key])}
                        onChange={(event) => setEditor((value) => value && { ...value, form: { ...value.form, [key]: event.target.value } })}
                        className="input"
                      />
                    </div>
                  ))}
                  <div className="sm:col-span-2">
                    <label htmlFor="p-size" className="label">Sizes (comma separated)</label>
                    <input id="p-size" value={editor.form.size} onChange={(event) => setEditor((value) => value && { ...value, form: { ...value.form, size: event.target.value } })} placeholder="S, M, L, XL or Free Size" className="input" />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="p-desc" className="label">Description</label>
                    <textarea id="p-desc" rows={4} value={editor.form.description} onChange={(event) => setEditor((value) => value && { ...value, form: { ...value.form, description: event.target.value } })} className="input" />
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={editor.form.isNew} onChange={(event) => setEditor((value) => value && { ...value, form: { ...value.form, isNew: event.target.checked } })} className="h-4 w-4 accent-[hsl(var(--rose))]" />
                    Show "New in" badge
                  </label>
                </div>
              </div>
              <div className="flex gap-2 border-t border-border p-4">
                <button type="button" onClick={() => setEditor(null)} className="btn-outline flex-1">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary flex-[2]">
                  {saving && <Spinner className="h-4 w-4" />} {editor.id ? "Save changes" : "Create product"}
                </button>
              </div>
            </motion.form>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Admin;
