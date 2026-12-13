import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Camera, ImagePlus, Info, Lightbulb, RefreshCw, ScanLine, Shirt, Sparkles, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import ProductCard from "@/components/ProductCard";
import QuickViewModal from "@/components/QuickViewModal";
import { PageHero, Spinner } from "@/components/ui/primitives";
import { apiRequest } from "@/services/api";
import { AUDIENCE_LABELS, normalizeProduct, OCCASIONS, type ApiProduct } from "@/services/catalog";
import { compressImage, extractPalette } from "@/lib/image";
import { cn, colorSwatch, formatPrice, getErrorMessage } from "@/lib/utils";
import type { Audience, Product } from "@/types";

type Analysis = {
  isOutfitPhoto: boolean;
  collection: Audience;
  garments: string[];
  style: string;
  occasion: string;
  detectedColors: string[];
  recommendedColors: string[];
  summary: string;
  tips: string[];
};

type StylistResponse = {
  source: "ai" | "fallback";
  notice?: string;
  analysis: Analysis;
  recommendations: Array<{ product: ApiProduct; reason: string; aiPick: boolean }>;
};

type Result = Omit<StylistResponse, "recommendations"> & { picks: Array<{ product: Product; reason: string; aiPick: boolean }> };

const AUDIENCES: Audience[] = ["any", "women", "men", "kids"];
const BUDGETS = [0, 2000, 5000, 10000, 25000];
const SCAN_STEPS = ["Reading the silhouette", "Mapping your colours", "Understanding the occasion", "Matching our collection"];
const MAX_FILE_BYTES = 15 * 1024 * 1024;

/** Live camera for laptops; phones use the native camera through the file input. */
const CameraSheet = ({ onCapture, onClose }: { onCapture: (file: File) => void; onClose: () => void }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let stream: MediaStream | undefined;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false })
      .then((media) => {
        stream = media;
        if (videoRef.current) videoRef.current.srcObject = media;
      })
      .catch(() => setError("Camera access was blocked. Allow it in your browser, or upload a photo instead."));
    return () => stream?.getTracks().forEach((track) => track.stop());
  }, []);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => blob && onCapture(new File([blob], "camera.jpg", { type: "image/jpeg" })), "image/jpeg", 0.9);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur" role="dialog" aria-modal="true" aria-label="Camera">
      <div className="surface-strong w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3">
          <p className="kicker">Live camera</p>
          <button onClick={onClose} className="btn-icon" aria-label="Close camera">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="relative aspect-[3/4] bg-black sm:aspect-video">
          {error ? (
            <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm text-white/80">{error}</p>
          ) : (
            <video ref={videoRef} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
          )}
          <div className="pointer-events-none absolute inset-6 rounded-3xl border border-white/30" />
        </div>
        <div className="flex justify-center p-4">
          <button onClick={capture} disabled={Boolean(error)} className="btn-sheen">
            <Camera className="h-4 w-4" /> Capture
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const Swatches = ({ title, colors }: { title: string; colors: string[] }) =>
  colors.length ? (
    <div>
      <p className="kicker mb-3">{title}</p>
      <div className="flex flex-wrap gap-2">
        {colors.map((color) => (
          <span key={color} className="chip !min-h-8 capitalize">
            <span className="h-3.5 w-3.5 rounded-full border border-border" style={{ background: colorSwatch(color) }} />
            {color}
          </span>
        ))}
      </div>
    </div>
  ) : null;

const AIStylist = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState("");
  const [palette, setPalette] = useState<string[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [audience, setAudience] = useState<Audience>("any");
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState(0);
  const [notes, setNotes] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [quickView, setQuickView] = useState<Product | null>(null);

  useEffect(() => {
    if (!analyzing) return;
    setStep(0);
    const timer = setInterval(() => setStep((value) => Math.min(value + 1, SCAN_STEPS.length - 1)), 1800);
    return () => clearInterval(timer);
  }, [analyzing]);

  const loadFile = useCallback(async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image file (JPG, PNG or WEBP).");
    if (file.size > MAX_FILE_BYTES) return toast.error("That photo is over 15 MB — please choose a smaller one.");
    setPreparing(true);
    setError("");
    setResult(null);
    try {
      const dataUrl = await compressImage(file);
      setImage(dataUrl);
      setPalette(await extractPalette(dataUrl).catch(() => []));
    } catch (err) {
      toast.error(getErrorMessage(err, "This image could not be opened."));
    } finally {
      setPreparing(false);
    }
  }, []);

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    void loadFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void loadFile(event.dataTransfer.files?.[0]);
  };

  const openCamera = () => {
    // Phones and tablets get the native camera (better quality, no permission prompt loop).
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch || !navigator.mediaDevices?.getUserMedia) {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.setAttribute("capture", "user");
      input.onchange = () => void loadFile(input.files?.[0]);
      input.click();
    } else setCameraOpen(true);
  };

  const reset = () => {
    setImage("");
    setPalette([]);
    setResult(null);
    setError("");
  };

  const analyze = async () => {
    if (!image) return;
    setAnalyzing(true);
    setError("");
    setResult(null);
    try {
      const data = await apiRequest<StylistResponse>("/ai/stylist", {
        method: "POST",
        timeoutMs: 100000,
        body: { image, palette, preferences: { audience, occasion: occasion || undefined, budget: budget || undefined, notes: notes.trim() || undefined } },
      });
      const { recommendations, ...rest } = data;
      setResult({ ...rest, picks: recommendations.map((entry) => ({ ...entry, product: normalizeProduct(entry.product) })) });
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (err) {
      setError(getErrorMessage(err, "The stylist couldn't analyse this photo. Please try again."));
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <>
      <PageHero
        kicker="AI Stylist · Vision"
        title={
          <>
            Your photo in. <span className="italic text-sheen">Your look</span> out.
          </>
        }
        description="Upload an outfit photo or a selfie. Our vision model reads the garments, colours and occasion, then picks pieces from our collection that suit you."
      />

      <section className="container grid gap-6 py-10 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
        {/* Photo stage */}
        <div>
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "relative aspect-[4/5] overflow-hidden rounded-[2rem] border-2 border-dashed transition sm:aspect-square lg:aspect-[6/7]",
              image ? "border-transparent" : "border-border",
              dragging && "border-rose bg-rose/5"
            )}
          >
            {image ? (
              <>
                <img src={image} alt="Your uploaded outfit" className="absolute inset-0 h-full w-full object-cover" />
                {analyzing && (
                  <div className="absolute inset-0">
                    <div className="grid-lines absolute inset-0 opacity-60" />
                    <div className="absolute inset-0 bg-gradient-to-b from-violet/20 via-transparent to-rose/20" />
                    <div className="absolute inset-x-0 h-24 -translate-y-1/2 animate-scan bg-gradient-to-b from-transparent via-aqua/40 to-transparent">
                      <div className="absolute inset-x-0 top-1/2 h-px bg-aqua shadow-[0_0_18px_hsl(var(--aqua))]" />
                    </div>
                    {["left-6 top-6 border-l-2 border-t-2", "right-6 top-6 border-r-2 border-t-2", "bottom-6 left-6 border-b-2 border-l-2", "bottom-6 right-6 border-b-2 border-r-2"].map((corner) => (
                      <span key={corner} className={cn("absolute h-8 w-8 rounded-sm border-aqua", corner)} />
                    ))}
                  </div>
                )}
                {!analyzing && (
                  <div className="absolute right-4 top-4 flex gap-2">
                    <button onClick={() => fileRef.current?.click()} className="btn-icon bg-background/80 backdrop-blur" aria-label="Choose another photo">
                      <RefreshCw className="h-4 w-4" />
                    </button>
                    <button onClick={reset} className="btn-icon bg-background/80 backdrop-blur" aria-label="Remove photo">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
                {palette.length > 0 && (
                  <div className="absolute bottom-4 left-4 flex items-center gap-1.5 rounded-full bg-background/80 p-1.5 pr-3 text-xs backdrop-blur">
                    {palette.map((color) => (
                      <span key={color} title={color} className="h-5 w-5 rounded-full border border-border" style={{ background: colorSwatch(color) }} />
                    ))}
                    <span className="ml-1 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Palette</span>
                  </div>
                )}
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 p-6 text-center">
                <div className="aurora-blob left-1/4 top-1/4 h-48 w-48 bg-violet/25" />
                <div className="ring-sheen relative flex h-20 w-20 items-center justify-center rounded-full bg-card">
                  {preparing ? <Spinner className="h-7 w-7" /> : <ScanLine className="h-8 w-8" />}
                </div>
                <div className="relative">
                  <p className="font-display text-3xl">Drop a photo here</p>
                  <p className="mt-1 text-sm text-muted-foreground">JPG, PNG or WEBP · full-length works best</p>
                </div>
                <div className="relative flex flex-wrap justify-center gap-2">
                  <button onClick={() => fileRef.current?.click()} className="btn-primary" disabled={preparing}>
                    <ImagePlus className="h-4 w-4" /> Upload photo
                  </button>
                  <button onClick={openCamera} className="btn-outline" disabled={preparing}>
                    <Camera className="h-4 w-4" /> Use camera
                  </button>
                </div>
              </div>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/*" className="hidden" onChange={onInput} />
          <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Your photo is resized on your device and used only for this analysis — it isn't saved.
          </p>
        </div>

        {/* Preferences */}
        <div className="surface flex flex-col gap-7 p-5 sm:p-7">
          <div>
            <p className="kicker mb-3">Styling for</p>
            <div className="grid grid-cols-4 gap-1 rounded-full bg-muted/60 p-1">
              {AUDIENCES.map((value) => (
                <button
                  key={value}
                  onClick={() => setAudience(value)}
                  className={cn("h-10 rounded-full text-xs font-semibold transition sm:text-sm", audience === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
                >
                  {value === "any" ? "Auto" : AUDIENCE_LABELS[value]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="kicker mb-3">Occasion</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setOccasion("")} className={cn("chip", !occasion && "chip-active")}>
                Detect from photo
              </button>
              {OCCASIONS.map((value) => (
                <button key={value} onClick={() => setOccasion(value)} className={cn("chip", occasion === value && "chip-active")}>
                  {value}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="kicker mb-3">Budget per piece</p>
            <div className="flex flex-wrap gap-2">
              {BUDGETS.map((value) => (
                <button key={value} onClick={() => setBudget(value)} className={cn("chip", budget === value && "chip-active")}>
                  {value ? `Under ${formatPrice(value)}` : "Any"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="stylist-notes" className="kicker mb-3 block">
              Anything else? <span className="normal-case tracking-normal text-muted-foreground/70">(optional)</span>
            </label>
            <input
              id="stylist-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={200}
              placeholder="e.g. pastel colours, light fabric for a summer wedding"
              className="input"
            />
          </div>

          <div className="mt-auto space-y-3">
            <button onClick={() => void analyze()} disabled={!image || analyzing || preparing} className="btn-sheen w-full !min-h-14 text-base">
              {analyzing ? <Spinner className="h-5 w-5" /> : <Wand2 className="h-5 w-5" />}
              {analyzing ? SCAN_STEPS[step] + "…" : image ? "Style me" : "Add a photo to begin"}
            </button>
            {analyzing && (
              <div className="flex gap-1.5" aria-hidden>
                {SCAN_STEPS.map((label, index) => (
                  <span key={label} className={cn("h-1 flex-1 rounded-full transition-colors duration-500", index <= step ? "bg-sheen" : "bg-muted")} />
                ))}
              </div>
            )}
            {analyzing && <p className="text-center text-xs text-muted-foreground">This usually takes a few seconds — longer if the server is waking up.</p>}
            {error && (
              <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm" role="alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <div className="flex-1">
                  <p>{error}</p>
                  <button onClick={() => void analyze()} className="mt-2 text-xs font-semibold underline">
                    Try again
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Results */}
      <div ref={resultsRef} className="scroll-mt-28">
        <AnimatePresence>
          {result && (
            <motion.section initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="container pb-16">
              {result.notice && (
                <div className="mb-6 flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold/10 p-4 text-sm">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  {result.notice}
                </div>
              )}
              {!result.analysis.isOutfitPhoto && (
                <div className="mb-6 flex items-start gap-3 rounded-2xl border border-border bg-muted/50 p-4 text-sm">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  We couldn't see an outfit clearly in this photo, so these picks are based on your preferences. A full-length photo gives better results.
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
                <div className="relative overflow-hidden rounded-[2rem] bg-foreground p-6 text-background sm:p-8">
                  <div className="aurora-blob -right-10 -top-10 h-56 w-56 bg-violet/50" />
                  <div className="aurora-blob -bottom-16 left-10 h-48 w-48 bg-rose/40 [animation-delay:-5s]" />
                  <div className="relative">
                    <p className="font-mono text-[10px] uppercase tracking-[0.28em] opacity-60">
                      {result.source === "ai" ? "AI reading" : "Colour match"} · {result.analysis.occasion} · {AUDIENCE_LABELS[result.analysis.collection] || "Everyone"}
                    </p>
                    <h2 className="mt-3 text-4xl leading-none sm:text-5xl">{result.analysis.style}</h2>
                    {result.analysis.summary && <p className="mt-4 max-w-xl text-sm leading-relaxed opacity-80 sm:text-base">{result.analysis.summary}</p>}
                    {result.analysis.garments.length > 0 && (
                      <div className="mt-5 flex flex-wrap gap-2">
                        {result.analysis.garments.map((garment) => (
                          <span key={garment} className="inline-flex items-center gap-1.5 rounded-full border border-background/20 px-3 py-1 text-xs capitalize">
                            <Shirt className="h-3 w-3" /> {garment}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="surface flex flex-col gap-6 p-6">
                  <Swatches title="We spotted" colors={result.analysis.detectedColors} />
                  <Swatches title="Colours that suit you" colors={result.analysis.recommendedColors} />
                  {result.analysis.tips.length > 0 && (
                    <div>
                      <p className="kicker mb-3">Stylist tips</p>
                      <ul className="space-y-2.5">
                        {result.analysis.tips.map((tip) => (
                          <li key={tip} className="flex gap-2.5 text-sm text-muted-foreground">
                            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {tip}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              <div className="mb-6 mt-12 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="kicker mb-2">Picked for you</p>
                  <h2 className="text-4xl leading-none sm:text-5xl">
                    {result.picks.length} pieces that <span className="italic text-sheen">suit you</span>
                  </h2>
                </div>
                <button onClick={reset} className="btn-outline">
                  <Sparkles className="h-4 w-4" /> Try another photo
                </button>
              </div>
              {result.picks.length ? (
                <div className="grid grid-cols-2 gap-x-2 gap-y-6 sm:gap-x-3 md:grid-cols-3 xl:grid-cols-4">
                  {result.picks.map(({ product, reason }) => (
                    <ProductCard key={product.id} product={product} note={reason} onQuickView={setQuickView} />
                  ))}
                </div>
              ) : (
                <p className="surface p-8 text-center text-sm text-muted-foreground">No pieces match those filters right now — try a higher budget or a different occasion.</p>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {cameraOpen && (
          <CameraSheet
            onClose={() => setCameraOpen(false)}
            onCapture={(file) => {
              setCameraOpen(false);
              void loadFile(file);
            }}
          />
        )}
      </AnimatePresence>
      <QuickViewModal product={quickView} onClose={() => setQuickView(null)} />
    </>
  );
};

export default AIStylist;
