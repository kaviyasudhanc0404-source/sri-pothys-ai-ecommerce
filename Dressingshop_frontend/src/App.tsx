import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Toaster } from "@/components/ui/sonner";
import { Spinner } from "@/components/ui/primitives";
import { BareLayout, RequireAuth, ScrollToTop, SiteLayout } from "@/components/layout/AppShell";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { warmUpServer } from "@/services/api";

const Home = lazy(() => import("./pages/Home"));
const Products = lazy(() => import("./pages/Products"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const AIStylist = lazy(() => import("./pages/AIStylist"));
const Cart = lazy(() => import("./pages/Cart"));
const Checkout = lazy(() => import("./pages/Checkout"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
const OrderHistory = lazy(() => import("./pages/OrderHistory"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const Profile = lazy(() => import("./pages/Profile"));
const Admin = lazy(() => import("./pages/Admin"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
});

const PageFallback = () => (
  <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground">
    <Spinner />
  </div>
);

const site = (page: JSX.Element) => <SiteLayout>{page}</SiteLayout>;
const member = (page: JSX.Element) => <SiteLayout><RequireAuth>{page}</RequireAuth></SiteLayout>;

const App = () => {
  useEffect(warmUpServer, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <Toaster />
              <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <ScrollToTop />
                <ErrorBoundary>
                  <Suspense fallback={<PageFallback />}>
                    <Routes>
                      <Route path="/" element={site(<Home />)} />
                      <Route path="/products" element={site(<Products />)} />
                      <Route path="/products/:id" element={site(<ProductDetail />)} />
                      <Route path="/ai-stylist" element={site(<AIStylist />)} />
                      <Route path="/cart" element={member(<Cart />)} />
                      <Route path="/checkout" element={member(<Checkout />)} />
                      <Route path="/order-success" element={member(<OrderSuccess />)} />
                      <Route path="/orders" element={member(<OrderHistory />)} />
                      <Route path="/wishlist" element={member(<Wishlist />)} />
                      <Route path="/profile" element={member(<Profile />)} />
                      <Route path="/admin" element={<BareLayout><RequireAuth admin><Admin /></RequireAuth></BareLayout>} />
                      <Route path="/login" element={<BareLayout><Login /></BareLayout>} />
                      <Route path="/signup" element={<BareLayout><Signup /></BareLayout>} />
                      <Route path="*" element={site(<NotFound />)} />
                    </Routes>
                  </Suspense>
                </ErrorBoundary>
              </BrowserRouter>
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
