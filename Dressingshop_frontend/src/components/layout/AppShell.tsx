import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Navbar, MobileDock } from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Chatbot from "@/components/Chatbot";
import { Spinner } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { serverStatusStore } from "@/services/api";

/** Explains the free-tier cold start instead of leaving shoppers staring at spinners. */
const ServerStatusBanner = () => {
  const status = useSyncExternalStore(serverStatusStore.subscribe, serverStatusStore.get);
  return (
    <AnimatePresence>
      {status !== "online" && (
        <motion.div
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          className="fixed left-1/2 top-20 z-[60] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 sm:top-24"
          role="status"
        >
          <div className="surface-strong flex items-center gap-3 !rounded-2xl px-4 py-3 text-xs">
            {status === "waking" ? <Spinner className="h-4 w-4 text-rose" /> : <span className="h-2.5 w-2.5 rounded-full bg-destructive" />}
            <p className="text-muted-foreground">
              {status === "waking" ? (
                <>
                  <span className="font-semibold text-foreground">Waking up the store…</span> the first visit can take up to a minute.
                </>
              ) : (
                <>
                  <span className="font-semibold text-foreground">Store server unreachable.</span> We'll keep trying — please check your connection.
                </>
              )}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const ScrollToTop = () => {
  const { pathname } = useLocation();
  // Braces matter: scroll methods return a Promise in current browsers, and React would call it as a cleanup.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);
  return null;
};

export const SiteLayout = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-[100svh] flex-col">
    <Navbar />
    <main className="flex-1">{children}</main>
    <Footer />
    <MobileDock />
    <Chatbot />
    <ServerStatusBanner />
  </div>
);

export const BareLayout = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <ServerStatusBanner />
  </>
);

/** Sends signed-out visitors to /login and brings them back afterwards. */
export const RequireAuth = ({ children, admin = false }: { children: ReactNode; admin?: boolean }) => {
  const { isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && !isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
};
