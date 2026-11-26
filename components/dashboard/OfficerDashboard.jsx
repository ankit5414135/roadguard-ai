import Link from "next/link";
import { ClipboardCheck, MessageSquareWarning, ScanSearch, Truck } from "lucide-react";
import StatCard from "@/components/dashboard/StatCard";
import ListCard from "@/components/dashboard/ListCard";
import NotificationsList from "@/components/dashboard/NotificationsList";
import StatusBadge from "@/components/ui/StatusBadge";
import { COMPLAINT_CATEGORY_LABELS, getLabel } from "@/lib/constants";
import { formatWardNumber, timeAgo } from "@/lib/format";

// For Inspection Officers: what is waiting for their decision, and their own drives.
export default function OfficerDashboard({ data }) {
  return (
    <div className="space-y-6">
      <section aria-label="Key numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Detections to review" value={data.toReviewCount} hint="AI found, not yet confirmed" icon={ScanSearch} tone="warning" testId="kpi-to-review" />
        <StatCard label="Complaints to review" value={data.complaintsToReviewCount} hint="Submitted by citizens" icon={MessageSquareWarning} tone="warning" testId="kpi-complaints-review" />
        <StatCard label="Repairs to verify" value={data.toVerifyCount} hint="Finished by crews" icon={ClipboardCheck} testId="kpi-to-verify" />
        <StatCard label="Potholes you reported" value={data.myDetected} icon={Truck} testId="kpi-my-detected" />
      </section>

      <p className="text-sm">
        <Link href="/detection" className="font-medium text-brand underline-offset-2 hover:underline">
          Analyze a new road photo
        </Link>
        <span className="text-muted"> to add potholes to the review queue.</span>
      </p>

      <section aria-label="My drives and vehicles" className="grid gap-4 lg:grid-cols-2">
        <ListCard title="My inspections" description="In progress and planned" emptyText="You have no active or planned inspections." testId="my-inspections">
          {data.drives.map((d) => (
            <li key={d.id} className="py-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span><Link href={`/inspections/${d.inspectionId}`} className="font-medium text-brand underline-offset-2 hover:underline">{d.inspectionId}</Link> <span className="text-muted">· {d.vehicle}</span></span>
                <StatusBadge kind="inspection" value={d.status} />
              </div>
              <p className="text-muted">{d.routeName}</p>
              {d.status === "in_progress" && (
                <>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-valuenow={d.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${d.inspectionId} progress`}>
                    <div className="h-full rounded-full bg-brand" style={{ width: `${d.progress}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {d.progress}% · {d.coveredKm} of {d.totalKm} km · {d.potholesFound} potholes found
                    {d.lastSyncAt ? ` · synced ${timeAgo(d.lastSyncAt)}` : ""}
                  </p>
                </>
              )}
            </li>
          ))}
        </ListCard>

        <ListCard title="My vehicles" emptyText="No vehicle is assigned to you." testId="my-vehicles">
          {data.vehicles.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>
                <Link href="/vehicles" className="font-medium text-brand underline-offset-2 hover:underline">{v.vehicleId}</Link>
                <span className="ml-2 text-muted">{v.registrationNumber}</span>
                {v.currentRoute && <span className="block text-xs text-muted">{v.currentRoute}</span>}
              </span>
              <StatusBadge kind="vehicle" value={v.status} />
            </li>
          ))}
        </ListCard>
      </section>

      <section aria-label="Waiting for review" className="grid gap-4 lg:grid-cols-2">
        <ListCard title="Detections waiting for review" description="Oldest first" count={data.toReviewCount} emptyText="Nothing is waiting for review." testId="detections-review">
          {data.toReview.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>
                <Link href={`/map?pothole=${p.potholeId}`} className="font-medium text-brand underline-offset-2 hover:underline">{p.potholeId}</Link>
                <span className="ml-2 text-muted">{p.road}, {formatWardNumber(p.ward)}</span>
                <span className="block text-xs text-muted">{timeAgo(p.detectedAt)}</span>
              </span>
              <StatusBadge kind="severity" value={p.severity} />
            </li>
          ))}
        </ListCard>

        <ListCard title="Complaints waiting for review" description="Oldest first" count={data.complaintsToReviewCount} emptyText="No complaints are waiting." testId="complaints-review">
          {data.complaintsToReview.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>
                <Link href={`/complaints/${c.complaintId}`} className="font-medium text-brand underline-offset-2 hover:underline">{c.complaintId}</Link>
                <span className="ml-2 text-muted">{getLabel(COMPLAINT_CATEGORY_LABELS, c.category)} · {c.road}</span>
                <span className="block text-xs text-muted">{timeAgo(c.createdAt)}</span>
              </span>
              <StatusBadge kind="complaint" value={c.status} />
            </li>
          ))}
        </ListCard>
      </section>

      <section aria-label="Repairs and notifications" className="grid gap-4 lg:grid-cols-2">
        <ListCard title="Repairs waiting for your verification" count={data.toVerifyCount} emptyText="No finished repairs to verify." testId="repairs-verify">
          {data.toVerify.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>
                <Link href={`/tickets/${t.ticketId}`} className="font-medium text-brand underline-offset-2 hover:underline">{t.ticketId}</Link>
                <span className="ml-2 text-muted">{t.road}, {formatWardNumber(t.ward)}</span>
                {t.assignedTeam && <span className="block text-xs text-muted">{t.assignedTeam}</span>}
              </span>
              <StatusBadge kind="severity" value={t.severity} />
            </li>
          ))}
        </ListCard>
        <NotificationsList {...data.notifications} />
      </section>
    </div>
  );
}
