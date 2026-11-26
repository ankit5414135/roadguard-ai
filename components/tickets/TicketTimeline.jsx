import Card from "@/components/ui/Card";
import { TICKET_STATUS_LABELS, getLabel } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";

// Every status change of the ticket, oldest first: what happened, who did it, when.
export default function TicketTimeline({ timeline }) {
  return (
    <Card data-testid="ticket-timeline">
      <h2 className="font-semibold">History</h2>
      <ol className="mt-4 space-y-5 border-l border-border pl-5">
        {timeline.map((entry, index) => (
          <li key={index} className="relative" data-status={entry.status}>
            <span className="absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-surface" aria-hidden="true" />
            <p className="text-sm font-medium">{getLabel(TICKET_STATUS_LABELS, entry.status)}</p>
            {entry.note && <p className="mt-0.5 text-sm text-muted">{entry.note}</p>}
            <p className="mt-0.5 text-xs text-muted">{entry.by} · {formatDateTime(entry.at)}</p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
