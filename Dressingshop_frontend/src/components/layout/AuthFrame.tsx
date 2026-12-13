import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, Sparkles } from "lucide-react";
import { Logo } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const AUTH_IMAGE = "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80";

/** Split-screen frame for sign-in and sign-up: editorial visual on the left, form on the right. */
export const AuthFrame = ({ kicker, title, subtitle, children, footer }: { kicker: string; title: ReactNode; subtitle: string; children: ReactNode; footer: ReactNode }) => (
  <div className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
    <aside className="relative hidden overflow-hidden bg-foreground lg:block">
      <img src={AUTH_IMAGE} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
      <div className="aurora-blob -left-20 top-1/3 h-80 w-80 bg-violet/40" />
      <div className="aurora-blob bottom-10 right-0 h-72 w-72 bg-rose/40 [animation-delay:-7s]" />
      <div className="absolute inset-x-10 bottom-10 text-white">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/60">Sri Pothys · Since 2000</p>
        <p className="mt-4 max-w-md font-display text-5xl leading-[1.02]">
          Silks from Swamimalai, <span className="italic text-sheen">styled by AI.</span>
        </p>
        <div className="mt-6 flex items-center gap-3 text-sm text-white/80">
          <span className="bg-sheen flex h-9 w-9 items-center justify-center rounded-full">
            <Sparkles className="h-4 w-4 text-white" />
          </span>
          Save favourites, track orders and get AI outfit picks.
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
