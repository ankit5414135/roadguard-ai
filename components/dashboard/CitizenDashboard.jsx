import Link from "next/link";
import { CheckCircle2, Hourglass, MessageSquareWarning, Wrench } from "lucide-react";
import StatCard from "@/components/dashboard/StatCard";
import ListCard from "@/components/dashboard/ListCard";
import NotificationsList from "@/components/dashboard/NotificationsList";
import StatusBadge from "@/components/ui/StatusBadge";
import { COMPLAINT_CATEGORY_LABELS, getLabel } from "@/lib/constants";
import { timeAgo } from "@/lib/format";

// For citizens: only their own complaints.
export default function CitizenDashboard({ data }) {
  const { counts } = data;
  return (
    <div className="space-y-6">
      <section aria-label="Key numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="My complaints" value={counts.total} icon={MessageSquareWarning} testId="kpi-total" />
        <StatCard label="Waiting for review" value={counts.waiting} icon={Hourglass} tone="warning" testId="kpi-waiting" />
        <StatCard label="Being repaired" value={counts.inProgress} hint="Verified, assigned or in progress" icon={Wrench} testId="kpi-in-progress" />
        <StatCard label="Resolved" value={counts.resolved} icon={CheckCircle2} tone="good" testId="kpi-resolved" />
      </section>

      <p className="text-sm">
        <Link href="/complaints/new" className="font-medium text-brand underline-offset-2 hover:underline">Report a road problem</Link>
        <span className="text-muted"> or </span>
        <Link href="/complaints" className="font-medium text-brand underline-offset-2 hover:underline">see all your complaints</Link>.
      </p>

      <section aria-label="My complaints" className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ListCard title="My latest complaints" emptyText="You have not reported any road problem yet." testId="my-complaints">
            {data.recent.map((c) => (
              <li key={c.id} className="py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span>
                    <Link href={`/complaints/${c.complaintId}`} className="font-medium text-brand underline-offset-2 hover:underline">{c.complaintId}</Link>
                    <span className="ml-2 text-muted">{getLabel(COMPLAINT_CATEGORY_LABELS, c.category)}{c.roadName ? ` · ${c.roadName}` : ""}</span>
                  </span>
                  <StatusBadge kind="complaint" value={c.status} />
                </div>
                <p className="mt-1 line-clamp-2 text-muted">{c.description}</p>
                <p className="mt-1 text-xs text-muted">
                  Reported {timeAgo(c.createdAt)}
                  {c.lastUpdate ? ` · last update ${timeAgo(c.lastUpdate.at)}: ${c.lastUpdate.note}` : ""}
                </p>
              </li>
            ))}
          </ListCard>
        </div>
        <NotificationsList {...data.notifications} />
      </section>

      <p className="text-sm text-muted" data-testid="city-snapshot">
        Across the city, {data.repairedCity} pothole{data.repairedCity === 1 ? " has" : "s have"} been repaired so far.
      </p>
    </div>
  );
}
