import Link from "next/link";
import { Plus } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import Badge from "@/components/ui/Badge";
import { inputClasses } from "@/components/ui/Input";
import { requireUser } from "@/lib/authz";
import { SEVERITIES, SEVERITY_LABELS, TICKET_STATUSES, TICKET_STATUS_LABELS } from "@/lib/constants";
import { dueLabel, formatWardNumber } from "@/lib/format";
import { can, PERMISSIONS } from "@/lib/permissions";
import { ticketListSchema } from "@/lib/validators";
import { listTickets } from "@/services/ticketService";

export const metadata = { title: "Tickets" };

// The filters are an ordinary GET form, so the page works (and can be bookmarked) without JavaScript.
export default async function TicketsPage({ searchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const flat = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const parsed = ticketListSchema.safeParse(flat);
  const filters = parsed.success ? parsed.data : { page: 1 };

  const result = await listTickets(user, filters);
  const staff = can(user.role, PERMISSIONS.TICKETS_VIEWALL);
  const canCreate = can(user.role, PERMISSIONS.TICKETS_CREATE);
  const hasFilters = Boolean(filters.status || filters.priority || filters.q || filters.overdue);

  const link = (page) => {
    const q = new URLSearchParams();
    for (const key of ["status", "priority", "q", "overdue"]) if (filters[key]) q.set(key, filters[key]);
    if (page > 1) q.set("page", String(page));
    return `/tickets${q.toString() ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title={staff ? "Maintenance tickets" : "My repair jobs"}
        description={staff ? "Repair jobs for confirmed potholes. Open a ticket, assign a team, and check the finished repair." : "Tickets assigned to you and to your team."}
        actions={canCreate && <Button href="/tickets/new"><Plus className="h-4 w-4" aria-hidden="true" /> New ticket</Button>}
      />

      <Card className="mb-4">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" data-testid="ticket-filters">
          <input type="search" name="q" defaultValue={filters.q || ""} placeholder="Search ticket ID or road" aria-label="Search tickets" className={inputClasses} maxLength={40} />
          <select name="status" defaultValue={filters.status || ""} aria-label="Filter by status" className={inputClasses}>
            <option value="">All statuses</option>
            {TICKET_STATUSES.map((s) => <option key={s} value={s}>{TICKET_STATUS_LABELS[s]}</option>)}
          </select>
          <select name="priority" defaultValue={filters.priority || ""} aria-label="Filter by priority" className={inputClasses}>
            <option value="">All priorities</option>
            {SEVERITIES.map((s) => <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>)}
          </select>
          <label className="flex h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="overdue" value="1" defaultChecked={Boolean(filters.overdue)} className="h-4 w-4" /> Overdue only
          </label>
          <div className="flex gap-2">
            <Button type="submit" variant="secondary" className="flex-1">Apply</Button>
            {hasFilters && <Button href="/tickets" variant="ghost">Clear</Button>}
          </div>
        </form>
      </Card>

      <Card className="p-0!" data-testid="ticket-list">
        <div className="border-b border-border px-5 py-3 text-sm text-muted" data-testid="ticket-total">
          {result.total} ticket{result.total === 1 ? "" : "s"}{hasFilters ? " match your filters" : ""}
        </div>
        {result.items.length === 0 ? (
          <div className="p-6 text-sm text-muted">
            {hasFilters ? "No tickets match these filters." : staff ? "There are no tickets yet." : "No repair jobs are assigned to you or your team right now."}
            {!hasFilters && canCreate && <> <Link href="/tickets/new" className="font-medium text-brand underline-offset-2 hover:underline">Open the first ticket</Link>.</>}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {result.items.map((t) => (
              <li key={t.id}>
                <Link href={`/tickets/${t.ticketId}`} className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-surface-muted" data-ticket-id={t.ticketId}>
                  <span className="min-w-0 text-sm">
                    <span className="font-medium">{t.ticketId}</span>
                    <span className="ml-2 text-muted">{t.issue}{t.wardNumber ? `, ${formatWardNumber(t.wardNumber)}` : ""}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {t.team ? `${t.team}${t.worker ? ` · ${t.worker}` : ""}` : "Not assigned yet"}
                      {t.dueDate && t.status !== "closed" ? ` · ${dueLabel(t.dueDate)}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge kind="ticket" value={t.status} />
                    <StatusBadge kind="severity" value={t.priority} />
                    {t.overdue && <Badge tone="critical">Overdue</Badge>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {result.pages > 1 && (
          <nav className="flex items-center justify-between border-t border-border px-5 py-3 text-sm" aria-label="Pages">
            {result.page > 1 ? <Link href={link(result.page - 1)} className="font-medium text-brand hover:underline">Previous</Link> : <span className="text-muted">Previous</span>}
            <span className="text-muted">Page {result.page} of {result.pages}</span>
            {result.page < result.pages ? <Link href={link(result.page + 1)} className="font-medium text-brand hover:underline">Next</Link> : <span className="text-muted">Next</span>}
          </nav>
        )}
      </Card>
    </>
  );
}
