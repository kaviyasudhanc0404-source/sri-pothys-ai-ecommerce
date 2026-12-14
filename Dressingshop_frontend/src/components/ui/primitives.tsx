import { useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { PLACEHOLDER_IMAGE } from "@/services/catalog";
import { cn } from "@/lib/utils";

/** Lazy image with a shimmer until loaded and a placeholder if the URL is broken. */
export const SmartImage = ({ src, alt, className, ...rest }: ImgHTMLAttributes<HTMLImageElement>) => {
  // State is keyed by source, so a new src always gets a fresh attempt.
  const [loadedSrc, setLoadedSrc] = useState<string>();
  const [failedSrc, setFailedSrc] = useState<string>();
  const failed = !src || failedSrc === src;
  const loaded = failed || loadedSrc === src;

  return (
    <img
      src={failed ? PLACEHOLDER_IMAGE : src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onLoad={() => setLoadedSrc(src)}
      onError={() => setFailedSrc(src)}
      className={cn("bg-muted transition-[opacity,transform] duration-700", loaded ? "opacity-100" : "opacity-0", className)}
      {...rest}
    />
  );
};

/** Pothys AI mark: a silk-border paisley (mangai) holding an AI spark. Inherits size and colour like a lucide icon. */
export const PaisleyMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M15.6 7.2c-1-.1-1.6-1-1.2-1.9.6-1.3 2.7-1.4 3.6.1 1.9 3 .6 9-3 12.4-3.1 2.9-8.3 3-9.9-.5-1.5-3.3.9-7.2 4.9-8 1.9-.4 3.4-1 4-2.6" />
    <path d="M10.8 12.2l.75 1.75 1.75.75-1.75.75-.75 1.75-.75-1.75-1.75-.75 1.75-.75z" fill="currentColor" strokeWidth={0.8} />
  </svg>
);

/** Two-letter monogram inside an iridescent ring. */
export const BrandMark = ({ className }: { className?: string }) => (
  <span className={cn("ring-sheen relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card", className)}>
    <span className="font-display text-lg italic leading-none text-sheen">SP</span>
  </span>
);

export const Logo = ({ compact = false }: { compact?: boolean }) => (
  <Link to="/" className="flex min-w-0 items-center gap-2.5" aria-label="Sri Pothys home">
    <BrandMark />
    {!compact && (
      <span className="min-w-0 leading-none">
        <span className="block truncate font-display text-xl">Sri Pothys</span>
        <span className="block truncate font-mono text-[9px] uppercase tracking-[0.28em] text-muted-foreground">Silks · Readymades</span>
      </span>
    )}
  </Link>
);

export const SectionHeader = ({
  kicker,
  title,
  description,
  action,
  className,
}: {
  kicker?: string;
  title: ReactNode;
  description?: string;
  action?: { label: string; to: string };
  className?: string;
}) => (
  <div className={cn("mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between", className)}>
    <div className="max-w-2xl">
      {kicker && <p className="kicker mb-3">{kicker}</p>}
      <h2 className="text-balance text-4xl leading-[1.05] sm:text-5xl">{title}</h2>
      {description && <p className="mt-3 text-sm text-muted-foreground sm:text-base">{description}</p>}
    </div>
    {action && (
      <Link to={action.to} className="btn-outline group self-start sm:self-auto">
        {action.label}
        <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </Link>
    )}
  </div>
);

/** Compact page header used by inner pages, with the aurora backdrop. */
export const PageHero = ({ kicker, title, description, children }: { kicker: string; title: ReactNode; description?: string; children?: ReactNode }) => (
  <section className="relative overflow-hidden border-b border-border/60">
    <div className="grid-lines absolute inset-0" />
    <div className="aurora-blob -left-24 -top-24 h-72 w-72 bg-rose/30" />
    <div className="aurora-blob -right-16 top-0 h-64 w-64 bg-gold/25 [animation-delay:-6s]" />
    <div className="container relative py-10 sm:py-14">
      <p className="kicker mb-3">{kicker}</p>
      <h1 className="text-balance text-4xl leading-none sm:text-6xl">{title}</h1>
      {description && <p className="mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">{description}</p>}
      {children}
    </div>
  </section>
);

export const EmptyState = ({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: { label: string; to: string };
}) => (
  <div className="surface mx-auto flex max-w-lg flex-col items-center px-6 py-14 text-center">
    <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">{icon}</div>
    <h2 className="text-3xl">{title}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{description}</p>
    {action && (
      <Link to={action.to} className="btn-primary mt-6">
        {action.label}
      </Link>
    )}
  </div>
);

export const Marquee = ({ items, className }: { items: string[]; className?: string }) => (
  <div className={cn("relative flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]", className)}>
    <div className="flex shrink-0 animate-marquee items-center gap-10 pr-10">
      {[...items, ...items].map((item, index) => (
        <span key={`${item}-${index}`} className="flex items-center gap-10 whitespace-nowrap">
          <span>{item}</span>
          <span className="text-sheen">✦</span>
        </span>
      ))}
    </div>
  </div>
);

export const Spinner = ({ className }: { className?: string }) => (
  <span className={cn("inline-block h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent", className)} aria-hidden />
);

export const Stars = ({ value, className }: { value: number; className?: string }) => (
  <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${value} out of 5`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <svg key={star} viewBox="0 0 20 20" className={cn("h-3.5 w-3.5", star <= Math.round(value) ? "fill-gold" : "fill-muted-foreground/25")}>
        <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9z" />
      </svg>
    ))}
  </span>
);
