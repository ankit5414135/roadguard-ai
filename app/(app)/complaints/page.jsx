import Link from "next/link";
import { Plus } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import StatusBadge from "@/components/ui/StatusBadge";
import { inputClasses } from "@/components/ui/Input";
import { requireUser } from "@/lib/authz";
import { COMPLAINT_CATEGORIES, COMPLAINT_CATEGORY_LABELS, COMPLAINT_STATUSES, COMPLAINT_STATUS_LABELS, getLabel } from "@/lib/constants";
import { formatDate, formatWardNumber } from "@/lib/format";
import { can, PERMISSIONS } from "@/lib/permissions";
import { complaintListSchema } from "@/lib/validators";
import { listComplaints } from "@/services/complaintService";

export const metadata = { title: "Complaints" };

// The filters are an ordinary GET form, so the page works (and can be bookmarked) without any JavaScript.
export default async function ComplaintsPage({ searchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const flat = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const parsed = complaintListSchema.safeParse(flat);
  const filters = parsed.success ? parsed.data : { page: 1 };

  const result = await listComplaints(user, filters);
  const staff = can(user.role, PERMISSIONS.COMPLAINTS_VIEWALL);
  const canCreate = can(user.role, PERMISSIONS.COMPLAINTS_CREATE);
  const hasFilters = Boolean(filters.status || filters.category || filters.q);

  const link = (page) => {
    const q = new URLSearchParams();
    if (filters.status) q.set("status", filters.status);
    if (filters.category) q.set("category", filters.category);
    if (filters.q) q.set("q", filters.q);
    if (page > 1) q.set("page", String(page));
    return `/complaints${q.toString() ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title={staff ? "Complaints" : "My complaints"}
        description={staff ? "Every complaint reported by citizens. Open one to verify or reject it." : "The road problems you reported and what happened to each one."}
        actions={canCreate && <Button href="/complaints/new"><Plus className="h-4 w-4" aria-hidden="true" /> Report a problem</Button>}
      />

      <Card className="mb-4">
        <form method="get" className="grid gap-3 sm:grid-cols-4" data-testid="complaint-filters">
          <input type="search" name="q" defaultValue={filters.q || ""} placeholder="Search ID, road or words" aria-label="Search complaints" className={inputClasses} maxLength={40} />
          <select name="status" defaultValue={filters.status || ""} aria-label="Filter by status" className={inputClasses}>
            <option value="">All statuses</option>
            {COMPLAINT_STATUSES.map((s) => <option key={s} value={s}>{COMPLAINT_STATUS_LABELS[s]}</option>)}
          </select>
          <select name="category" defaultValue={filters.category || ""} aria-label="Filter by category" className={inputClasses}>
            <option value="">All categories</option>
            {COMPLAINT_CATEGORIES.map((c) => <option key={c} value={c}>{COMPLAINT_CATEGORY_LABELS[c]}</option>)}
          </select>
          <div className="flex gap-2">
            <Button type="submit" variant="secondary" className="flex-1">Apply</Button>
            {hasFilters && <Button href="/complaints" variant="ghost">Clear</Button>}
          </div>
        </form>
      </Card>

      <Card className="p-0!" data-testid="complaint-list">
        <div className="border-b border-border px-5 py-3 text-sm text-muted" data-testid="complaint-total">
          {result.total} complaint{result.total === 1 ? "" : "s"}{hasFilters ? " match your filters" : ""}
        </div>
        {result.items.length === 0 ? (
          <div className="p-6 text-sm text-muted">
            {hasFilters ? "No complaints match these filters." : staff ? "No complaints have been reported yet." : "You have not reported any road problem yet."}
            {!hasFilters && canCreate && (
              <> <Link href="/complaints/new" className="font-medium text-brand underline-offset-2 hover:underline">Report the first one</Link>.</>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {result.items.map((c) => (
              <li key={c.id}>
                <Link href={`/complaints/${c.complaintId}`} className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-surface-muted" data-complaint-id={c.complaintId}>
                  <span className="min-w-0 text-sm">
                    <span className="font-medium">{c.complaintId}</span>
                    <span className="ml-2 text-muted">{getLabel(COMPLAINT_CATEGORY_LABELS, c.category)}{c.roadName ? ` · ${c.roadName}` : ""}{c.wardNumber ? `, ${formatWardNumber(c.wardNumber)}` : ""}</span>
                    <span className="mt-0.5 line-clamp-1 block text-muted">{c.description}</span>
                    <span className="mt-0.5 block text-xs text-muted">{formatDate(c.createdAt)}{c.reporter ? ` · ${c.reporter}` : ""}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge kind="complaint" value={c.status} />
                    {c.severity && <StatusBadge kind="severity" value={c.severity} />}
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
