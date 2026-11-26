import { ArrowRight, ChevronDown, MapPin } from "lucide-react";
import Button from "@/components/ui/Button";

export default function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border">
      <div className="bg-grid absolute inset-0 -z-10 opacity-60" aria-hidden="true" />

      <div className="mx-auto max-w-6xl px-6 pb-24 pt-20 text-center sm:pt-28">
        <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs text-muted">
          <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          AI-Powered Municipal Road Intelligence
        </p>

        <h1 className="mt-6 text-5xl font-semibold tracking-tight sm:text-7xl">
          Smarter Roads.
          <br />
          <span className="text-brand">Safer Cities.</span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted">
          AI-powered municipal road intelligence. Detect potholes from road footage, locate them
          on a map, and turn every finding into a tracked repair.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button href="/dashboard" size="lg">
            Launch Dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button href="#how-it-works" size="lg" variant="secondary">
            See how it works <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
