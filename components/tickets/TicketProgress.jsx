import { Check } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Card from "@/components/ui/Card";
import { TICKET_STATUS_LABELS } from "@/lib/constants";

const FLOW = ["open", "assigned", "in_progress", "resolved", "closed"];

// The repair as a row of steps. "On Hold" sits between In Progress and Resolved, so it is shown as a notice.
export default function TicketProgress({ status }) {
  const onHold = status === "on_hold";
  const current = FLOW.indexOf(onHold ? "in_progress" : status);
  return (
    <Card data-testid="ticket-progress">
      <h2 className="font-semibold">Progress</h2>
      <ol className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
        {FLOW.map((step, index) => {
          const done = index < current || (index === current && status === "closed");
          const isCurrent = index === current && !done;
          return (
            <li key={step} className="flex items-center gap-2 text-sm" aria-current={isCurrent ? "step" : undefined}>
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium ${done ? "border-brand bg-brand text-white dark:text-slate-900" : isCurrent ? "border-brand text-brand" : "border-border text-muted"}`}>
                {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
              </span>
              <span className={done || isCurrent ? "font-medium" : "text-muted"}>{TICKET_STATUS_LABELS[step]}</span>
            </li>
          );
        })}
      </ol>
      {onHold && <Alert tone="info" className="mt-4">The work is on hold. The reason is in the history.</Alert>}
    </Card>
  );
}
