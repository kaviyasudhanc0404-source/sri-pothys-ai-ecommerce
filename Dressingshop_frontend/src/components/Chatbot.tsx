import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, X } from "lucide-react";
import { PaisleyMark, SmartImage } from "@/components/ui/primitives";
import { STORE } from "@/components/layout/Footer";
import { apiRequest } from "@/services/api";
import { normalizeProduct, type ApiProduct } from "@/services/catalog";
import { cn, formatPrice } from "@/lib/utils";
import type { Product } from "@/types";

interface Message {
  role: "user" | "assistant";
  content: string;
  products?: Product[];
}

const QUICK_PROMPTS = ["Suggest a wedding saree", "Festival kurta for men", "What size should I pick?", "Where is the store?"];

const WELCOME: Message = {
  role: "assistant",
  content: "Vanakkam! I'm **Pothys AI**. Ask me for outfit ideas, sizing help, prices, or anything about your order.",
};

/** Answers that work even when the AI service is down. */
const offlineAnswer = (question: string) => {
  const text = question.toLowerCase();
  if (/address|location|where|visit|store/.test(text)) return `We're at ${STORE.address}. Call us on ${STORE.phone}.`;
  if (/ship|deliver/.test(text)) return "Shipping is free on orders of ₹999 and above (₹99 below that). Delivery usually takes 5–7 business days.";
  if (/return|exchange|refund/.test(text)) return "You can return items within 7 days of delivery. Contact the store with your order number to start a return.";
  if (/pay|cod|upi|card/.test(text)) return "Payment is collected on delivery — cash, UPI or card.";
  if (/order|track|cancel/.test(text)) return "Open **Orders** to track every order. You can cancel there until the order is shipped.";
  return null;
};

/** Minimal, safe markdown: **bold** and "- " / "1. " lists. */
const RichText = ({ text }: { text: string }) => {
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
      part.startsWith("**") && part.endsWith("**") ? <strong key={index}>{part.slice(2, -2)}</strong> : <Fragment key={index}>{part}</Fragment>
    );

  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    blocks.push(
      <ul key={`list-${blocks.length}`} className="my-1 list-disc space-y-1 pl-4">
        {list.map((item, index) => (
          <li key={index}>{inline(item)}</li>
        ))}
      </ul>
    );
    list = [];
  };

  text.split("\n").forEach((line) => {
    const item = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if (item) return list.push(item[1]);
    flush();
    if (line.trim()) blocks.push(<p key={`p-${blocks.length}`}>{inline(line)}</p>);
  });
  flush();
  return <div className="space-y-1.5">{blocks}</div>;
};

// Pages with a sticky purchase bar above the mobile dock; the orb sits higher there.
const STICKY_BAR_PATHS = /^\/(cart|products\/[a-f\d]{24})\/?$/i;

const Chatbot = () => {
  const { pathname } = useLocation();
  const raised = STICKY_BAR_PATHS.test(pathname);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 200);
  }, [open]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || loading) return;

    const history = [...messages, { role: "user" as const, content }];
    setMessages(history);
    setInput("");
    setLoading(true);

    try {
      const data = await apiRequest<{ reply: string; products?: ApiProduct[] }>("/chatbot/message", {
        method: "POST",
        body: { messages: history.filter((message) => message !== WELCOME).map(({ role, content: body }) => ({ role, content: body })) },
      });
      setMessages((current) => [...current, { role: "assistant", content: data.reply, products: (data.products || []).map(normalizeProduct) }]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content:
            offlineAnswer(content) ||
            `I can't reach my styling brain right now. Please try again in a moment, or call the store on ${STORE.phone}.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AnimatePresence>
        {!open && (
          <motion.button
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            onClick={() => setOpen(true)}
            className={cn("fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-sheen text-white shadow-[0_12px_40px_-10px_hsl(var(--glow)/0.8)] ring-1 ring-white/25 animate-sheen md:bottom-6 md:right-6", raised ? "bottom-[10.5rem]" : "bottom-28")}
            aria-label="Chat with Pothys AI"
          >
            <span className="absolute inset-0 animate-pulse-ring rounded-full bg-rose/40" />
            <PaisleyMark className="relative h-7 w-7" />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.section
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            className="surface-strong fixed inset-x-2 bottom-2 z-[65] flex h-[min(82svh,640px)] flex-col overflow-hidden md:inset-x-auto md:bottom-6 md:right-6 md:w-[400px]"
            aria-label="Pothys AI assistant"
          >
            <header className="flex items-center gap-3 border-b border-border px-4 py-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sheen text-white animate-sheen">
                <PaisleyMark className="h-5 w-5" />
              </span>
              <div className="flex-1">
                <p className="font-display text-xl leading-none">Pothys AI</p>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" /> Shopping & styling assistant
                </p>
              </div>
              <button onClick={() => setOpen(false)} className="btn-icon" aria-label="Close chat">
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
              {messages.map((message, index) => (
                <div key={index} className={cn("flex flex-col", message.role === "user" ? "items-end" : "items-start")}>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-3xl px-4 py-2.5 text-sm leading-relaxed",
                      message.role === "user" ? "rounded-br-md bg-foreground text-background" : "rounded-bl-md bg-muted"
                    )}
                  >
                    <RichText text={message.content} />
                  </div>
                  {message.products?.length ? (
                    <div className="mt-2 flex w-full gap-2 overflow-x-auto scrollbar-hide">
                      {message.products.map((product) => (
                        <Link
                          key={product.id}
                          to={`/products/${product.id}`}
                          onClick={() => setOpen(false)}
                          className="flex w-56 shrink-0 items-center gap-2.5 rounded-2xl border border-border bg-card/70 p-2 transition hover:border-foreground/30"
                        >
                          <SmartImage src={product.image} alt="" className="h-14 w-11 rounded-xl object-cover" />
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold">{product.name}</span>
                            <span className="text-xs text-muted-foreground">{formatPrice(product.price)}</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
              {loading && (
                <div className="flex w-16 items-center justify-center gap-1 rounded-3xl rounded-bl-md bg-muted px-4 py-3.5">
                  {[0, 1, 2].map((dot) => (
                    <span key={dot} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${dot * 120}ms` }} />
                  ))}
                </div>
              )}
              <div ref={endRef} />
            </div>

            {messages.length <= 2 && (
              <div className="flex gap-2 overflow-x-auto px-4 pb-2 scrollbar-hide">
                {QUICK_PROMPTS.map((prompt) => (
                  <button key={prompt} onClick={() => void send(prompt)} disabled={loading} className="chip shrink-0 bg-background/40">
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void send(input);
              }}
              className="border-t border-border p-3"
            >
              <div className="flex items-end gap-2 field-focus rounded-3xl border border-border bg-background/60 p-1.5 pl-4">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={input}
                  maxLength={1000}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void send(input);
                    }
                  }}
                  placeholder="Ask about outfits, sizes, orders…"
                  className="max-h-28 min-h-10 flex-1 resize-none bg-transparent py-2.5 text-sm outline-none placeholder:text-muted-foreground/70"
                  aria-label="Message"
                />
                <button type="submit" disabled={loading || !input.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition disabled:opacity-40" aria-label="Send">
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
};

export default Chatbot;
