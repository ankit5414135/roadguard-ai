import { ArrowRight } from "lucide-react";
import Button from "@/components/ui/Button";

export default function CallToAction() {
  return (
    <section className="px-6 pb-20">
      <div className="mx-auto max-w-4xl rounded-2xl bg-sidebar px-6 py-14 text-center text-white">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Ready to see the platform?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-slate-400">
          Open the dashboard and explore RoadGuard AI. Everything shown is simulated demo data.
        </p>
        <div className="mt-8">
          <Button href="/dashboard" size="lg">
            Launch Dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
