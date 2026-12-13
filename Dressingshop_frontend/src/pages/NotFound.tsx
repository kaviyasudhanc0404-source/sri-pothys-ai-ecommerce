import { Link } from "react-router-dom";
import { ArrowLeft, Sparkles } from "lucide-react";

const NotFound = () => (
  <section className="relative flex min-h-[70vh] items-center overflow-hidden">
    <div className="grid-lines absolute inset-0" />
    <div className="aurora-blob left-1/4 top-10 h-72 w-72 bg-violet/30" />
    <div className="aurora-blob bottom-0 right-1/4 h-64 w-64 bg-rose/25 [animation-delay:-6s]" />
    <div className="container relative text-center">
      <p className="kicker">Error 404</p>
      <h1 className="mt-4 font-display text-[clamp(6rem,22vw,14rem)] leading-none text-sheen">404</h1>
      <p className="mx-auto mt-2 max-w-md text-muted-foreground">This page has slipped off the rail. Let's get you back to the collection.</p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Link to="/" className="btn-primary">
          <ArrowLeft className="h-4 w-4" /> Back home
        </Link>
        <Link to="/ai-stylist" className="btn-outline">
          <Sparkles className="h-4 w-4" /> Ask the AI Stylist
        </Link>
      </div>
    </div>
  </section>
);

export default NotFound;
