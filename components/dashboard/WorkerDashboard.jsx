import Link from "next/link";
import { CheckCircle2, ClipboardList, PauseCircle, Timer, UsersRound } from "lucide-react";
import StatCard from "@/components/dashboard/StatCard";
import ListCard from "@/components/dashboard/ListCard";
import NotificationsList from "@/components/dashboard/NotificationsList";
import StatusBadge from "@/components/ui/StatusBadge";
import Card from "@/components/ui/Card";
import { dueLabel, formatWardNumber } from "@/lib/format";

// For Field Workers: only the repair jobs assigned to them.
export default function WorkerDashboard({ data }) {
  const now = new Date();
  return (
    <div className="space-y-6">
      <section aria-label="Key numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="My active jobs" value={data.counts.active} icon={ClipboardList} testId="kpi-active" />
        <StatCard label="Overdue" value={data.counts.overdue} hint="Past the due date" icon={Timer} tone={data.counts.overdue ? "critical" : "good"} testId="kpi-overdue" />
        <StatCard label="On hold" value={data.counts.onHold} icon={PauseCircle} tone="warning" testId="kpi-on-hold" />
        <StatCard label="Repairs finished" value={data.counts.completed} icon={CheckCircle2} tone="good" testId="kpi-completed" />
      </section>

      <section aria-label="My jobs" className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ListCard title="My repair jobs" description="Earliest deadline first" emptyText="You have no active repair jobs." testId="my-jobs">
            {data.active.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <Link href={`/tickets/${t.ticketId}`} className="font-medium text-brand underline-offset-2 hover:underline">{t.ticketId}</Link>
                  <span className="ml-2 text-muted">{t.road}, {formatWardNumber(t.ward)}</span>
                  <span className={`block text-xs ${t.dueDate < now ? "font-medium text-red-600 dark:text-red-400" : "text-muted"}`}>{dueLabel(t.dueDate, now)}</span>
                </span>
                <span className="flex shrink-0 gap-1.5">
                  <StatusBadge kind="severity" value={t.severity} />
                  <StatusBadge kind="ticket" value={t.status} />
                </span>
              </li>
            ))}
          </ListCard>
        </div>

        <Card data-testid="my-team">
          <h2 className="flex items-center gap-2 font-semibold">
            <UsersRound className="h-4 w-4 text-brand" aria-hidden="true" />
            My team
          </h2>
          {data.teams.length === 0 ? (
            <p className="mt-4 text-sm text-muted">You are not in a repair team yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {data.teams.map((team) => (
                <li key={team.id} className="text-sm">
                  <p className="font-medium"><Link href={`/teams/${team.id}`} className="text-brand underline-offset-2 hover:underline">{team.name}</Link></p>
                  <p className="text-xs text-muted">Leader: {team.leader || "not set"} · {team.memberCount} member{team.memberCount === 1 ? "" : "s"}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <section aria-label="Finished and notifications" className="grid gap-4 lg:grid-cols-2">
        <ListCard title="Recently finished" emptyText="No finished repairs yet." testId="recently-done">
          {data.recentlyDone.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>
                <Link href={`/tickets/${t.ticketId}`} className="font-medium text-brand underline-offset-2 hover:underline">{t.ticketId}</Link>
                <span className="ml-2 text-muted">{t.road}</span>
              </span>
              <StatusBadge kind="ticket" value={t.status} />
            </li>
          ))}
        </ListCard>
        <NotificationsList {...data.notifications} />
      </section>
    </div>
  );
}
