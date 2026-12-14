import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, Sparkles } from "lucide-react";
import { Logo } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const AUTH_IMAGE = "/images/looks/auth-bridal.webp";

/** Split-screen frame for sign-in and sign-up: editorial visual on the left, form on the right. */
export const AuthFrame = ({ kicker, title, subtitle, children, footer }: { kicker: string; title: ReactNode; subtitle: string; children: ReactNode; footer: ReactNode }) => (
  <div className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
    <aside className="relative hidden p-3 lg:sticky lg:top-0 lg:block lg:h-svh">
      <div className="relative h-full overflow-hidden rounded-[2rem] bg-muted">
        <img src={AUTH_IMAGE} alt="Bride in a rani-pink lehenga with gold zari and kundan jewellery" className="absolute inset-0 h-full w-full object-cover object-[38%_30%]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/25" />

        <span className="absolute left-6 top-6 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/30 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.25em] text-white backdrop-blur-md">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-aqua" /> The bridal edit
        </span>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="absolute right-6 top-1/3 w-52 rounded-2xl border border-white/20 bg-black/35 p-3 text-white backdrop-blur-xl"
        >
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-white/70">
            <Sparkles className="h-3 w-3 text-aqua" /> AI Stylist
          </p>
          <p className="mt-1.5 text-sm leading-snug">Rani-pink lehenga · gold zari · kundan set</p>
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/15">
            <div className="h-full w-[92%] rounded-full bg-sheen" />
          </div>
          <p className="mt-1 text-right font-mono text-[10px] text-white/70">92% match</p>
        </motion.div>

        <div className="absolute inset-x-8 bottom-8 text-white">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/70">Sri Pothys · Since 2000</p>
          <p className="mt-3 max-w-md font-display text-5xl leading-[1.02]">
            Silks from Swamimalai, <span className="italic text-sheen">styled by AI.</span>
          </p>
          <p className="mt-4 max-w-sm text-sm text-white/80">Save favourites, track every order and get outfit picks matched to your colours.</p>
        </div>
      </div>
    </aside>

    <main className="relative flex flex-col overflow-hidden px-5 py-6 sm:px-10">
      <div className="aurora-blob -right-24 -top-24 h-72 w-72 bg-rose/20 lg:hidden" />
      <div className="relative flex items-center justify-between">
        <Logo />
        <Link to="/" className="btn-ghost !min-h-9 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to store
        </Link>
      </div>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="relative mx-auto my-auto w-full max-w-md py-10">
        <p className="kicker">{kicker}</p>
        <h1 className="mt-3 text-5xl leading-none">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{subtitle}</p>
        <div className="mt-8">{children}</div>
        <div className="mt-8 text-center text-sm text-muted-foreground">{footer}</div>
      </motion.div>
    </main>
  </div>
);

export const Field = ({ label, error, id, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; id: string }) => (
  <div className={className}>
    <label htmlFor={id} className="label">
      {label}
    </label>
    <input id={id} className={cn("input", error && "border-destructive")} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...props} />
    {error && (
      <p id={`${id}-error`} className="mt-1 text-xs text-destructive">
        {error}
      </p>
    )}
  </div>
);

export const PasswordField = ({ label, error, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; id: string }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <input id={id} type={visible ? "text" : "password"} className={cn("input pr-12", error && "border-destructive")} aria-invalid={Boolean(error)} {...props} />
        <button type="button" onClick={() => setVisible((value) => !value)} className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground" aria-label={visible ? "Hide password" : "Show password"}>
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
};
