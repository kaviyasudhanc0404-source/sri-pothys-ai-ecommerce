import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Mail, MapPin, Phone } from "lucide-react";
import { toast } from "sonner";
import { Logo, Spinner } from "@/components/ui/primitives";
import { apiRequest } from "@/services/api";
import { getErrorMessage } from "@/lib/utils";

export const STORE = {
  phone: "+91 88702 94044",
  phoneHref: "tel:+918870294044",
  email: "sripothysswamimalai2000@gmail.com",
  address: "62, North St, Swamimalai, Kumbakonam, Alavandipuram, Tamil Nadu 612302",
  mapsHref: "https://www.google.com/maps/search/?api=1&query=Sri+Pothys+Silks+Readymades+62+North+St+Swamimalai+Kumbakonam",
};

const SHOP_LINKS = [
  { label: "Silk sarees", to: "/products?category=Sarees" },
  { label: "Lehengas", to: "/products?category=Lehengas" },
  { label: "Menswear", to: "/products?for=men" },
  { label: "Kidswear", to: "/products?for=kids" },
  { label: "Wedding edit", to: "/products?occasion=Wedding" },
];

const HELP_LINKS = [
  { label: "Track my order", to: "/orders" },
  { label: "AI Stylist", to: "/ai-stylist" },
  { label: "My account", to: "/profile" },
  { label: "Wishlist", to: "/wishlist" },
];

const Newsletter = () => {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await apiRequest("/newsletter", { method: "POST", body: { email } });
      toast.success("You're on the list", { description: "New drops and festive edits, straight to your inbox." });
      setEmail("");
    } catch (error) {
      toast.error("Couldn't subscribe", { description: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="field-focus flex w-full max-w-md items-center gap-2 rounded-full border border-border bg-background/50 p-1.5 pl-5">
      <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
      <input
        type="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="Your email for new drops"
        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
        aria-label="Email address"
      />
      <button type="submit" disabled={busy} className="btn-primary !min-h-10 !px-4" aria-label="Subscribe">
        {busy ? <Spinner className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
      </button>
    </form>
  );
};

const Footer = () => (
  <footer className="relative mt-24 overflow-hidden border-t border-border/60 pb-28 md:pb-10">
    <div className="aurora-blob -bottom-40 left-1/4 h-80 w-80 bg-rose/20" />
    <div className="container relative pt-16">
      <div className="grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div className="col-span-2 space-y-5 lg:col-span-1">
          <Logo />
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            Silks and everyday readymades from our family store in Swamimalai — serving customers since 2000, now styled with AI.
          </p>
          <Newsletter />
        </div>

        <div>
          <p className="kicker mb-4">Shop</p>
          <ul className="space-y-2.5 text-sm">
            {SHOP_LINKS.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className="text-muted-foreground transition hover:text-foreground">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="kicker mb-4">Help</p>
          <ul className="space-y-2.5 text-sm">
            {HELP_LINKS.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className="text-muted-foreground transition hover:text-foreground">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="col-span-2 lg:col-span-1">
          <p className="kicker mb-4">Visit the store</p>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li>
              <a href={STORE.mapsHref} target="_blank" rel="noreferrer" className="flex gap-2.5 transition hover:text-foreground">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" /> {STORE.address}
              </a>
            </li>
            <li>
              <a href={STORE.phoneHref} className="flex items-center gap-2.5 transition hover:text-foreground">
                <Phone className="h-4 w-4 shrink-0" /> {STORE.phone}
              </a>
            </li>
            <li>
              <a href={`mailto:${STORE.email}`} className="flex items-center gap-2.5 break-all transition hover:text-foreground">
                <Mail className="h-4 w-4 shrink-0" /> {STORE.email}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <p aria-hidden className="pointer-events-none mt-16 select-none text-center font-display text-[18vw] leading-none text-foreground/[0.04] lg:text-[13rem]">
        Sri Pothys
      </p>

      <div className="flex flex-col items-center justify-between gap-3 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row">
        <p>
          © {new Date().getFullYear()} Sri Pothys Silks & Readymades. All rights reserved. ·{" "}
          <a href="/credits.html" className="underline-offset-4 transition hover:text-foreground hover:underline">
            Photo credits
          </a>
        </p>
        <p className="font-mono uppercase tracking-widest">Free shipping ₹999+ · 7-day returns · Pay on delivery</p>
      </div>
    </div>
  </footer>
);

export default Footer;
