import Link from "next/link";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import BarList from "@/components/analytics/BarList";
import LineChart from "@/components/analytics/LineChart";
import { COMPLAINT_CATEGORIES, COMPLAINT_CATEGORY_LABELS, COMPLAINT_STATUSES, COMPLAINT_STATUS_LABELS, POTHOLE_STATUSES, POTHOLE_STATUS_LABELS, SEVERITY_LABELS } from "@/lib/constants";
import { formatDateTime, formatRupees, formatWardNumber } from "@/lib/format";
import { ANALYTICS_RANGES, analyticsQuerySchema } from "@/lib/validators";
import { getAnalytics } from "@/services/analyticsService";

export const metadata = { title: "Analytics" };

const SEVERITY_COLORS = { critical: "#dc2626", high: "#ea580c", medium: "#d97706", low: "#059669" };
const RANGE_LABELS = { 30: "30 days", 90: "90 days", 180: "6 months", 365: "1 year" };

function Stat({ label, value, note, testId }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums" data-testid={testId}>{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </Card>
  );
}
const changeNote = (c) => (c === null ? "No earlier period to compare" : c === 0 ? "Same as the period before" : `${c > 0 ? "+" : ""}${c}% vs the period before`);

export default async function AnalyticsPage({ searchParams }) {
  const query = await searchParams;
  const parsed = analyticsQuerySchema.safeParse({ days: query.days });
  const days = parsed.success ? parsed.data.days : 90;
  const a = await getAnalytics(days);
  const h = a.headline;

  return (
    <>
      <PageHeader
        title="Analytics"
        description={`Calculated from the real records in the database. Updated ${formatDateTime(a.period.generatedAt)}.`}
        actions={
          <nav aria-label="Period" className="flex flex-wrap gap-1 rounded-lg border border-border bg-surface p-1 text-sm" data-testid="range">
            {ANALYTICS_RANGES.map((r) => (
              <Link key={r} href={`/analytics?days=${r}`} aria-current={r === days ? "page" : undefined} className={`rounded-md px-3 py-1.5 ${r === days ? "bg-brand text-white" : "text-muted hover:bg-surface-muted"}`}>{RANGE_LABELS[r]}</Link>
            ))}
          </nav>
        }
      />

      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="headline">
        <Stat label={`Potholes found (last ${RANGE_LABELS[days]})`} value={h.potholesFound.value} note={changeNote(h.potholesFound.change)} testId="k-found" />
        <Stat label={`Repairs finished (last ${RANGE_LABELS[days]})`} value={h.repairsFinished.value} note={changeNote(h.repairsFinished.change)} testId="k-repairs" />
        <Stat label={`Complaints received (last ${RANGE_LABELS[days]})`} value={h.complaints.value} note={changeNote(h.complaints.change)} testId="k-complaints" />
        <Stat label="Complaints resolved" value={h.complaintResolutionRate === null ? "n/a" : `${h.complaintResolutionRate}%`} note="of those received in the period" testId="k-resolution" />
        <Stat label="Potholes needing repair now" value={h.activePotholes} note={`${h.criticalActive} critical`} testId="k-active" />
        <Stat label="Open tickets now" value={h.openTickets} note={`${h.awaitingCheck} waiting for a check`} testId="k-open" />
        <Stat label="Overdue tickets now" value={h.overdueTickets} testId="k-overdue" />
        <Stat label="Average road health" value={a.roads.health.average === null ? "n/a" : `${a.roads.health.average}/100`} note={`${a.roads.health.total} roads`} testId="k-health" />
      </section>

      <Card className="mt-6">
        <h2 className="font-semibold">Activity over time</h2>
        <p className="mb-3 text-sm text-muted">Each point counts a {a.trend.bucketDays === 1 ? "day" : `${a.trend.bucketDays}-day period`}, starting on the date shown.</p>
        <LineChart labels={a.trend.labels} series={a.trend.series} title={`Potholes found, complaints received and repairs finished over the last ${RANGE_LABELS[days]}`} />
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <h2 className="font-semibold">Potholes needing repair, by severity</h2>
          <p className="mb-3 text-sm text-muted">Right now: not yet repaired or rejected.</p>
          <BarList testId="by-severity" rows={a.potholes.active.map((r) => ({ key: r.severity, label: SEVERITY_LABELS[r.severity], value: r.count, color: SEVERITY_COLORS[r.severity] }))} empty="No potholes need repair." />
        </Card>
        <Card>
          <h2 className="font-semibold">All potholes, by stage</h2>
          <p className="mb-3 text-sm text-muted">Every pothole on record.</p>
          <BarList testId="by-status" rows={POTHOLE_STATUSES.map((s) => ({ key: s, label: POTHOLE_STATUS_LABELS[s], value: a.potholes.byStatus[s] || 0 }))} empty="No potholes yet." />
        </Card>
        <Card>
          <h2 className="font-semibold">Complaints by type</h2>
          <p className="mb-3 text-sm text-muted">Received in the last {RANGE_LABELS[days]}.</p>
          <BarList testId="by-category" rows={COMPLAINT_CATEGORIES.map((c) => ({ key: c, label: COMPLAINT_CATEGORY_LABELS[c], value: a.complaints.categories[c] || 0 }))} />
        </Card>
        <Card>
          <h2 className="font-semibold">Complaints by stage</h2>
          <p className="mb-3 text-sm text-muted">Where those complaints are today.</p>
          <BarList testId="by-complaint-status" rows={COMPLAINT_STATUSES.map((s) => ({ key: s, label: COMPLAINT_STATUS_LABELS[s], value: a.complaints.statuses[s] || 0 }))} />
        </Card>
      </div>

      <Card className="mt-6" data-testid="repairs">
        <h2 className="font-semibold">Repair performance</h2>
        <p className="mb-3 text-sm text-muted">Repairs finished in the last {RANGE_LABELS[days]} (from ticket opened to the worker marking it finished).</p>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div className="rounded-lg bg-surface-muted p-3"><dt className="text-xs text-muted">Finished</dt><dd className="text-xl font-semibold" data-testid="r-finished">{a.repairs.finished}</dd></div>
          <div className="rounded-lg bg-surface-muted p-3"><dt className="text-xs text-muted">Average time</dt><dd className="text-xl font-semibold" data-testid="r-avg">{a.repairs.avgDays === null ? "n/a" : `${a.repairs.avgDays} days`}</dd></div>
          <div className="rounded-lg bg-surface-muted p-3"><dt className="text-xs text-muted">Finished on time</dt><dd className="text-xl font-semibold" data-testid="r-ontime">{a.repairs.onTimeRate === null ? "n/a" : `${a.repairs.onTimeRate}%`}</dd></div>
          <div className="rounded-lg bg-surface-muted p-3"><dt className="text-xs text-muted">Recorded cost</dt><dd className="text-xl font-semibold" data-testid="r-cost">{formatRupees(a.repairs.totalCost)}</dd><dd className="text-xs text-muted">{a.repairs.costKnown} of {a.repairs.finished} repairs have a cost</dd></div>
        </dl>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[320px] text-left text-sm">
            <thead><tr className="text-xs text-muted"><th className="py-1 pr-3 font-medium">Priority</th><th className="py-1 pr-3 font-medium">Finished</th><th className="py-1 font-medium">Average days</th></tr></thead>
            <tbody>{a.repairs.byPriority.map((p) => <tr key={p.priority} className="border-t border-border"><td className="py-2 pr-3"><Badge tone={p.priority}>{SEVERITY_LABELS[p.priority]}</Badge></td><td className="py-2 pr-3">{p.finished}</td><td className="py-2">{p.avgDays === null ? "n/a" : p.avgDays}</td></tr>)}</tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-6">
        <h2 className="font-semibold">Wards</h2>
        <p className="mb-3 text-sm text-muted">Most potholes needing repair first. Complaints are for the last {RANGE_LABELS[days]}; the rest is today.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm" data-testid="ward-table">
            <thead><tr className="text-xs text-muted"><th className="py-1 pr-3 font-medium">Ward</th><th className="py-1 pr-3 font-medium">Potholes to repair</th><th className="py-1 pr-3 font-medium">Critical or high</th><th className="py-1 pr-3 font-medium">Complaints</th><th className="py-1 pr-3 font-medium">Open tickets</th><th className="py-1 font-medium">Road health</th></tr></thead>
            <tbody>
              {a.wards.map((w) => (
                <tr key={w.id} className="border-t border-border" data-ward={w.number}>
                  <td className="py-2 pr-3 font-medium">{formatWardNumber(w.number)} {w.name}</td>
                  <td className="py-2 pr-3" data-col="active">{w.activePotholes}</td>
                  <td className="py-2 pr-3">{w.severe}</td>
                  <td className="py-2 pr-3">{w.complaints}</td>
                  <td className="py-2 pr-3">{w.openTickets}</td>
                  <td className="py-2">{w.avgHealth === null ? "n/a" : `${w.avgHealth}/100`}</td>
                </tr>
              ))}
              {a.wards.length === 0 && <tr><td colSpan={6} className="py-3 text-muted">No wards yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <h2 className="font-semibold">Road health</h2>
          <p className="mb-3 text-sm text-muted">A road starts at 100; every pothole still needing repair takes points off by severity.</p>
          <BarList testId="health-bands" rows={[
            { key: "good", label: "Good (80 and above)", value: a.roads.health.good, color: "#059669" },
            { key: "fair", label: "Fair (50 to 79)", value: a.roads.health.fair, color: "#d97706" },
            { key: "poor", label: "Poor (below 50)", value: a.roads.health.poor, color: "#dc2626" },
          ]} empty="No roads yet." />
          <h3 className="mb-2 mt-5 text-sm font-semibold">Roads in the worst condition</h3>
          <ul className="divide-y divide-border text-sm" data-testid="worst-roads">
            {a.roads.worst.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                <span>{r.name}<span className="block text-xs text-muted">{r.ward} · {r.activePotholes} pothole{r.activePotholes === 1 ? "" : "s"} to repair</span></span>
                <span className="font-semibold tabular-nums">{r.healthScore}/100</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="font-semibold">Repair teams</h2>
          <p className="mb-3 text-sm text-muted">Repairs finished in the last {RANGE_LABELS[days]}; open and overdue are today.</p>
          {a.teams.length === 0 ? <p className="text-sm text-muted">There are no teams yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm" data-testid="team-table">
                <thead><tr className="text-xs text-muted"><th className="py-1 pr-3 font-medium">Team</th><th className="py-1 pr-3 font-medium">Finished</th><th className="py-1 pr-3 font-medium">Avg days</th><th className="py-1 pr-3 font-medium">Open</th><th className="py-1 font-medium">Overdue</th></tr></thead>
                <tbody>
                  {a.teams.map((t) => (
                    <tr key={t.id} className="border-t border-border" data-team-id={t.id}>
                      <td className="py-2 pr-3"><Link href={`/teams/${t.id}`} className="font-medium text-brand underline-offset-2 hover:underline">{t.name}</Link></td>
                      <td className="py-2 pr-3" data-col="finished">{t.finished}</td>
                      <td className="py-2 pr-3">{t.avgDays === null ? "n/a" : t.avgDays}</td>
                      <td className="py-2 pr-3">{t.open}</td>
                      <td className="py-2">{t.overdue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
