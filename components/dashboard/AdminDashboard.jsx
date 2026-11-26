import Link from "next/link";
import { AlertOctagon, AlertTriangle, CheckCircle2, ClipboardList, Clock, HeartPulse, IndianRupee, MessageSquareWarning, Timer, Wrench } from "lucide-react";
import StatCard from "@/components/dashboard/StatCard";
import DistributionBars from "@/components/dashboard/DistributionBars";
import TrendColumns from "@/components/dashboard/TrendColumns";
import ListCard from "@/components/dashboard/ListCard";
import StatusBadge from "@/components/ui/StatusBadge";
import { COMPLAINT_STATUS_LABELS, SEVERITIES, SEVERITY_LABELS, TICKET_STATUS_LABELS, TICKET_STATUSES } from "@/lib/constants";
import { formatRupees, formatWardNumber, timeAgo } from "@/lib/format";

// City-wide view for Municipal Admin and Super Admin.
export default function AdminDashboard({ data }) {
  const { kpis } = data;

  return (
    <div className="space-y-6">
      <section aria-label="Key numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Potholes needing repair" value={kpis.activePotholes} hint={`${kpis.totalPotholes} recorded in total`} icon={AlertTriangle} testId="kpi-active-potholes" />
        <StatCard label="Critical and still open" value={kpis.criticalActive} hint="Highest priority" icon={AlertOctagon} tone="critical" testId="kpi-critical" />
        <StatCard label="Awaiting assignment" value={kpis.awaitingAssignment} hint="Confirmed, no team yet" icon={Clock} tone="warning" testId="kpi-awaiting" />
        <StatCard label="Repaired" value={kpis.repaired} icon={CheckCircle2} tone="good" testId="kpi-repaired" />

        <StatCard label="Open tickets" value={kpis.openTickets} hint={`${kpis.totalTickets} tickets in total`} icon={ClipboardList} testId="kpi-open-tickets" />
        <StatCard label="Overdue tickets" value={kpis.overdueTickets} hint="Past their due date" icon={Timer} tone={kpis.overdueTickets ? "critical" : "good"} testId="kpi-overdue" />
        <StatCard label="Complaints to review" value={kpis.pendingComplaints} hint={`${kpis.totalComplaints} received in total`} icon={MessageSquareWarning} tone="warning" testId="kpi-complaints" />
        <StatCard label="Average road health" value={kpis.avgRoadHealth === null ? "No data" : `${kpis.avgRoadHealth}/100`} hint="Across all roads" icon={HeartPulse} testId="kpi-road-health" />
      </section>

      <section aria-label="Repair performance" className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Average repair time" value={kpis.avgResolutionDays === null ? "No data" : `${kpis.avgResolutionDays} days`} hint="From ticket opened to repair finished" icon={Wrench} testId="kpi-resolution" />
        <StatCard label="Repair spending recorded" value={formatRupees(kpis.totalRepairCost)} hint="Resolved and closed tickets" icon={IndianRupee} testId="kpi-cost" />
      </section>

      <section aria-label="Charts" className="grid gap-4 lg:grid-cols-2">
        <TrendColumns title="Potholes detected per month" description="Last 6 months" items={data.trend} />
        <DistributionBars
          title="Open potholes by severity"
          description="Detected, confirmed, assigned or in progress"
          items={SEVERITIES.map((s) => ({ label: SEVERITY_LABELS[s], value: data.activeSeverity[s] || 0, tone: s }))}
        />
        <DistributionBars
          title="Tickets by status"
          items={TICKET_STATUSES.map((s) => ({ label: TICKET_STATUS_LABELS[s], value: data.ticketStatus[s] || 0 }))}
        />
        <DistributionBars
          title="Open potholes by ward"
          items={data.wardLoad.map((w) => ({ label: `${formatWardNumber(w.number)} · ${w.name}`, value: w.value }))}
        />
      </section>

      <section aria-label="Details" className="grid gap-4 lg:grid-cols-2">
        <ListCard title="Roads in the worst condition" description="Lowest health score first" emptyText="No roads recorded." testId="worst-roads">
          {data.worstRoads.map((road) => (
            <li key={road.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>
                {road.name}
                <span className="ml-2 text-xs text-muted">{formatWardNumber(road.ward)}</span>
              </span>
              <span className="font-medium tabular-nums">{road.healthScore}/100</span>
            </li>
          ))}
        </ListCard>

        <ListCard title="Latest open potholes" emptyText="No open potholes." testId="recent-potholes">
          {data.recent.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>
                <Link href={`/map?pothole=${p.potholeId}`} className="font-medium text-brand underline-offset-2 hover:underline">{p.potholeId}</Link>
                <span className="ml-2 text-muted">{p.road}, {formatWardNumber(p.ward)}</span>
                <span className="block text-xs text-muted">{timeAgo(p.detectedAt)}</span>
              </span>
              <span className="flex shrink-0 gap-1.5">
                <StatusBadge kind="severity" value={p.severity} />
                <StatusBadge kind="pothole" value={p.status} />
              </span>
            </li>
          ))}
        </ListCard>
      </section>

      <DistributionBars
        title="Complaints by status"
        items={Object.keys(COMPLAINT_STATUS_LABELS).map((s) => ({ label: COMPLAINT_STATUS_LABELS[s], value: data.complaintStatus[s] || 0 }))}
      />
    </div>
  );
}
