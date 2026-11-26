import { Check } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Card from "@/components/ui/Card";
import { COMPLAINT_STATUS_LABELS } from "@/lib/constants";

const FLOW = ["submitted", "ai_analysis", "under_review", "verified", "assigned", "in_progress", "resolved", "closed"];

// The workflow from the brief as a row of steps: done, current, still to come.
// A rejected complaint stops after "Under Review" and says so.
export default function ComplaintProgress({ status }) {
  const rejected = status === "rejected";
  const current = rejected ? FLOW.indexOf("under_review") : FLOW.indexOf(status);

  return (
    <Card data-testid="complaint-progress">
      <h2 className="font-semibold">Progress</h2>
      <ol className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {FLOW.map((step, index) => {
          const done = index < current || (!rejected && index === current && status === "closed");
          const isCurrent = index === current && !done;
          return (
            <li key={step} className="flex items-center gap-2 text-sm" aria-current={isCurrent && !rejected ? "step" : undefined}>
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium ${done ? "border-brand bg-brand text-white dark:text-slate-900" : isCurrent && !rejected ? "border-brand text-brand" : "border-border text-muted"}`}>
                {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
              </span>
              <span className={done || (isCurrent && !rejected) ? "font-medium" : "text-muted"}>{COMPLAINT_STATUS_LABELS[step]}</span>
            </li>
          );
        })}
      </ol>
      {rejected && <Alert tone="error" className="mt-4">This complaint was not accepted. The reason is in the history.</Alert>}
    </Card>
  );
}
