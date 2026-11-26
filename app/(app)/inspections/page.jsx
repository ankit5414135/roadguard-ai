import Link from "next/link";
import { Plus } from "lucide-react";
import ProgressBar from "@/components/inspections/ProgressBar";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import { inputClasses } from "@/components/ui/Input";
import { requireUser } from "@/lib/authz";
import { INSPECTION_STATUSES, INSPECTION_STATUS_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { can, PERMISSIONS } from "@/lib/permissions";
import { inspectionListSchema } from "@/lib/validators";
import { listInspections } from "@/services/inspectionService";

export const metadata = { title: "Inspections" };

export default async function InspectionsPage({ searchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const flat = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const parsed = inspectionListSchema.safeParse(flat);
  const filters = parsed.success ? parsed.data : { page: 1 };
  const result = await listInspections(user, filters);
  const canPlan = can(user.role, PERMISSIONS.INSPECTIONS_MANAGE);
  const hasFilters = Boolean(filters.status || filters.q);

  const link = (page) => {
    const q = new URLSearchParams();
    if (filters.status) q.set("status", filters.status);
    if (filters.q) q.set("q", filters.q);
    if (page > 1) q.set("page", String(page));
    return `/inspections${q.toString() ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Inspection drives"
        description="Vehicle drives along planned routes, and the potholes they found."
        actions={canPlan && <Button href="/inspections/new"><Plus className="h-4 w-4" aria-hidden="true" /> Plan a drive</Button>}
      />
      <Card className="mb-4">
        <form method="get" className="grid gap-3 sm:grid-cols-3" data-testid="inspection-filters">
          <input type="search" name="q" defaultValue={filters.q || ""} placeholder="Search drive ID or route" aria-label="Search drives" className={inputClasses} maxLength={40} />
          <select name="status" defaultValue={filters.status || ""} aria-label="Filter by status" className={inputClasses}>
            <option value="">All statuses</option>
            {INSPECTION_STATUSES.map((s) => <option key={s} value={s}>{INSPECTION_STATUS_LABELS[s]}</option>)}
          </select>
          <div className="flex gap-2">
            <Button type="submit" variant="secondary" className="flex-1">Apply</Button>
            {hasFilters && <Button href="/inspections" variant="ghost">Clear</Button>}
          </div>
        </form>
      </Card>

      <Card className="p-0!" data-testid="inspection-list">
        <div className="border-b border-border px-5 py-3 text-sm text-muted" data-testid="inspection-total">
          {result.total} drive{result.total === 1 ? "" : "s"}{hasFilters ? " match your filters" : ""}
        </div>
        {result.items.length === 0 ? (
          <div className="p-6 text-sm text-muted">
            {hasFilters ? "No drives match these filters." : "No inspection drives yet."}
            {!hasFilters && canPlan && <> <Link href="/inspections/new" className="font-medium text-brand underline-offset-2 hover:underline">Plan the first one</Link>.</>}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {result.items.map((d) => (
              <li key={d.id}>
                <Link href={`/inspections/${d.inspectionId}`} className="block px-5 py-3.5 hover:bg-surface-muted" data-inspection-id={d.inspectionId}>
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-sm">
                      <span className="font-medium">{d.inspectionId}</span>
                      <span className="ml-2 text-muted">{d.routeName}</span>
                      <span className="mt-0.5 block text-xs text-muted">{d.vehicle} · {d.officer} · {d.scheduledFor ? formatDate(d.scheduledFor) : "No date"} · {d.potholesFound} pothole{d.potholesFound === 1 ? "" : "s"} found</span>
                    </span>
                    <StatusBadge kind="inspection" value={d.status} />
                  </span>
                  {["in_progress", "completed"].includes(d.status) && (
                    <span className="mt-2 flex items-center gap-3 text-xs text-muted">
                      <span className="flex-1"><ProgressBar percent={d.progress} label={`${d.inspectionId} progress`} /></span>
                      <span>{d.coveredKm} of {d.totalKm} km</span>
                    </span>
                  )}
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
