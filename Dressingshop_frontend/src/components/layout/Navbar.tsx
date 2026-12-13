import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Home, LayoutDashboard, LogOut, Moon, Package, Search, ShoppingBag, Sparkles, Store, Sun, User } from "lucide-react";
import { Logo } from "@/components/ui/primitives";
import SearchPalette from "@/components/layout/SearchPalette";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useTheme } from "@/context/ThemeContext";
import { useWishlist } from "@/context/WishlistContext";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/products", label: "Shop" },
  { to: "/ai-stylist", label: "AI Stylist", ai: true },
  { to: "/orders", label: "Orders" },
];

const CountBadge = ({ count }: { count: number }) =>
  count > 0 ? (
    <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sheen px-1 font-mono text-[10px] font-semibold text-white animate-sheen">
      {count > 99 ? "99+" : count}
    </span>
  ) : null;

const AccountMenu = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => !ref.current?.contains(event.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!isAuthenticated) {
    return (
      <Link to="/login" state={{ from: location.pathname }} className="btn-primary !min-h-10 !px-4">
        <User className="h-4 w-4" /> <span className="hidden sm:inline">Sign in</span>
      </Link>
    );
  }

  const items = [
    { to: "/profile", label: "My profile", icon: User },
    { to: "/orders", label: "My orders", icon: Package },
    { to: "/wishlist", label: "Wishlist", icon: Heart },
    ...(isAdmin ? [{ to: "/admin", label: "Admin dashboard", icon: LayoutDashboard }] : []),
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((value) => !value)}
        className="ring-sheen flex h-10 w-10 items-center justify-center rounded-full bg-card text-sm font-bold"
        aria-label="Account menu"
        aria-expanded={open}
      >
        {user?.firstName?.[0]?.toUpperCase() || "U"}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="surface-strong absolute right-0 top-12 w-64 overflow-hidden p-2"
          >
            <div className="px-3 pb-3 pt-2">
              <p className="truncate text-sm font-semibold">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
            {items.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition hover:bg-muted">
                <Icon className="h-4 w-4 text-muted-foreground" /> {label}
              </Link>
            ))}
            <button
              onClick={() => {
                logout();
                navigate("/");
              }}
              className="mt-1 flex w-full items-center gap-3 rounded-xl border-t border-border px-3 py-2.5 text-sm text-destructive transition hover:bg-destructive/10"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const Navbar = () => {
  const [searchOpen, setSearchOpen] = useState(false);
  const { totalItems } = useCart();
  const { items: saved } = useWishlist();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((event.target as HTMLElement)?.tagName || "");
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-50 px-2 pt-2 sm:px-3 sm:pt-3">
        <nav className="surface-strong container flex h-16 items-center justify-between gap-2 !rounded-full !px-2.5 sm:!px-3" aria-label="Main">
          <div className="pl-1">
            <Logo />
          </div>

          <div className="hidden items-center gap-1 rounded-full bg-muted/50 p-1 md:flex">
            {NAV_LINKS.map((link) => {
              const active = link.to === "/" ? location.pathname === "/" : location.pathname.startsWith(link.to);
              return (
                <NavLink key={link.to} to={link.to} className="relative rounded-full px-4 py-2 text-sm font-medium">
                  {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-card shadow-sm" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                  <span className={cn("relative flex items-center gap-1.5", active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                    {link.ai && <Sparkles className="h-3.5 w-3.5 text-rose" />}
                    {link.label}
                  </span>
                </NavLink>
              );
            })}
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1">
            <button onClick={() => setSearchOpen(true)} className="btn-icon lg:w-auto lg:gap-2 lg:border lg:border-border lg:px-3.5 lg:text-xs lg:text-muted-foreground" aria-label="Search">
              <Search className="h-[18px] w-[18px]" />
              <span className="hidden lg:inline">Search</span>
              <kbd className="hidden rounded-md bg-muted px-1.5 font-mono text-[10px] lg:inline">⌘K</kbd>
            </button>
            <button onClick={toggleTheme} className="btn-icon" aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}>
              {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>
            <Link to="/wishlist" className="btn-icon relative hidden md:inline-flex" aria-label="Wishlist">
              <Heart className="h-[18px] w-[18px]" />
              <CountBadge count={saved.length} />
            </Link>
            <Link to="/cart" className="btn-icon relative hidden md:inline-flex" aria-label="Bag">
              <ShoppingBag className="h-[18px] w-[18px]" />
              <CountBadge count={totalItems} />
            </Link>
            <div className="pl-1">
              <AccountMenu />
            </div>
          </div>
        </nav>
      </header>
      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
};

/** App-style bottom dock for phones, with the AI Stylist as the centre orb. */
export const MobileDock = () => {
  const { totalItems } = useCart();
  const { items: saved } = useWishlist();
  const location = useLocation();

  const items = [
    { to: "/", label: "Home", icon: Home },
    { to: "/products", label: "Shop", icon: Store },
    { to: "/ai-stylist", label: "Stylist", icon: Sparkles, orb: true },
    { to: "/wishlist", label: "Saved", icon: Heart, count: saved.length },
    { to: "/cart", label: "Bag", icon: ShoppingBag, count: totalItems },
  ];

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-50 px-3 md:hidden" aria-label="Quick navigation">
      <div className="surface-strong mx-auto flex max-w-md items-end justify-between !rounded-[1.75rem] px-2 py-1.5">
        {items.map(({ to, label, icon: Icon, orb, count }) => {
          const active = to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);
          return (
            <Link key={to} to={to} className="relative flex flex-1 flex-col items-center gap-0.5 py-1" aria-label={label}>
              {orb ? (
                <span className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-sheen text-white shadow-[0_10px_30px_-8px_hsl(var(--rose)/0.8)] animate-sheen">
                  <Icon className="h-6 w-6" />
                </span>
              ) : (
                <span className={cn("relative flex h-8 w-10 items-center justify-center rounded-full transition", active && "bg-muted")}>
                  <Icon className={cn("h-5 w-5", active ? "text-foreground" : "text-muted-foreground")} />
                  {count ? <CountBadge count={count} /> : null}
                </span>
              )}
              <span className={cn("text-[10px] font-medium", active ? "text-foreground" : "text-muted-foreground")}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
