import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import DeleteTeam from "@/components/teams/DeleteTeam";
import Alert from "@/components/ui/Alert";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import { requireUser } from "@/lib/authz";
import { TICKET_STATUSES, TICKET_STATUS_LABELS } from "@/lib/constants";
import { can, PERMISSIONS } from "@/lib/permissions";
import { getTeam } from "@/services/teamService";

export const metadata = { title: "Team" };

export default async function TeamPage({ params, searchParams }) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const team = await getTeam(user, id);
  if (!team) notFound(); // also shown when a field worker asks for another team

  const staff = can(user.role, PERMISSIONS.TEAMS_VIEWALL);
  return (
    <>
      <Link href="/teams" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {staff ? "All teams" : "My team"}
      </Link>
      <PageHeader
        title={team.name}
        description={`Leader: ${team.leader} · ${team.memberCount} member${team.memberCount === 1 ? "" : "s"}`}
        actions={team.canManage && <Button href={`/teams/${team.id}/edit`} variant="secondary"><Pencil className="h-4 w-4" aria-hidden="true" /> Edit team</Button>}
      />
      {query.created === "1" && <Alert tone="success" className="mb-4">Team created. You can now assign tickets to it.</Alert>}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card data-testid="team-members">
            <h2 className="font-semibold">Members</h2>
            <ul className="mt-3 divide-y divide-border text-sm">
              {team.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 py-2.5" data-member-id={m.id}>
                  <span>
                    {staff && user.role !== "field_worker" && team.canManage ? <Link href={`/users/${m.id}`} className="font-medium text-brand underline-offset-2 hover:underline">{m.name}</Link> : <span className="font-medium">{m.name}</span>}
                    {m.email && <span className="ml-2 text-muted">{m.email}</span>}
                    {m.unfinished > 0 && <span className="block text-xs text-muted">{m.unfinished} unfinished ticket{m.unfinished === 1 ? "" : "s"}</span>}
                  </span>
                  <span className="flex gap-1.5">
                    {m.isLeader && <Badge tone="brand">Leader</Badge>}
                    {m.status !== "active" && <Badge tone="critical">Disabled</Badge>}
                  </span>
                </li>
              ))}
              {team.members.length === 0 && <li className="py-3 text-muted">No members.</li>}
            </ul>
          </Card>

          <Card data-testid="team-tickets">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold">Recent tickets</h2>
              <Link href="/tickets" className="text-sm font-medium text-brand underline-offset-2 hover:underline">All tickets</Link>
            </div>
            {team.recentTickets.length === 0 ? <p className="mt-2 text-sm text-muted">This team has no tickets yet.</p> : (
              <ul className="mt-3 divide-y divide-border text-sm">
                {team.recentTickets.map((t) => (
                  <li key={t.ticketId} className="flex items-center justify-between gap-3 py-2.5">
                    <span><Link href={`/tickets/${t.ticketId}`} className="font-medium text-brand underline-offset-2 hover:underline">{t.ticketId}</Link> <span className="text-muted">{t.issue}{t.worker ? ` · ${t.worker}` : ""}</span></span>
                    <StatusBadge kind="ticket" value={t.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card data-testid="team-stats">
            <h2 className="font-semibold">Workload</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-surface-muted p-3"><dt className="text-xs text-muted">Open</dt><dd className="text-xl font-semibold" data-testid="stat-open">{team.stats.open}</dd></div>
              <div className="rounded-lg bg-surface-muted p-3"><dt className="text-xs text-muted">Overdue</dt><dd className="text-xl font-semibold" data-testid="stat-overdue">{team.stats.overdue}</dd></div>
              <div className="rounded-lg bg-surface-muted p-3"><dt className="text-xs text-muted">Waiting for a check</dt><dd className="text-xl font-semibold">{team.stats.resolved}</dd></div>
              <div className="rounded-lg bg-surface-muted p-3"><dt className="text-xs text-muted">Closed</dt><dd className="text-xl font-semibold">{team.stats.closed}</dd></div>
            </dl>
            <ul className="mt-3 space-y-1 text-xs text-muted">
              {TICKET_STATUSES.filter((s) => team.stats.byStatus[s]).map((s) => <li key={s}>{TICKET_STATUS_LABELS[s]}: {team.stats.byStatus[s]}</li>)}
            </ul>
          </Card>
          {team.canManage && (
            <Card>
              <h2 className="font-semibold text-red-600 dark:text-red-400">Delete team</h2>
              <p className="mb-3 mt-2 text-sm text-muted">A team with ticket history cannot be deleted.</p>
              <DeleteTeam team={{ id: team.id, name: team.name }} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
