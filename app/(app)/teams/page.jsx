import Link from "next/link";
import { Plus } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import { requireUser } from "@/lib/authz";
import { can, PERMISSIONS } from "@/lib/permissions";
import { listTeams } from "@/services/teamService";

export const metadata = { title: "Teams" };

export default async function TeamsPage() {
  const user = await requireUser();
  const teams = await listTeams(user);
  const staff = can(user.role, PERMISSIONS.TEAMS_VIEWALL);
  const canManage = can(user.role, PERMISSIONS.TEAMS_MANAGE);

  return (
    <>
      <PageHeader
        title={staff ? "Repair teams" : "My team"}
        description={staff ? "The crews that do the repairs, and how much work each has." : "The team you work in."}
        actions={canManage && <Button href="/teams/new"><Plus className="h-4 w-4" aria-hidden="true" /> New team</Button>}
      />
      {teams.length === 0 ? (
        <Card><p className="text-sm text-muted" data-testid="no-teams">{staff ? "There are no teams yet." : "You are not in a repair team yet. An administrator can add you."}{canManage && <> <Link href="/teams/new" className="font-medium text-brand underline-offset-2 hover:underline">Create the first team</Link>.</>}</p></Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="team-list">
          {teams.map((t) => (
            <li key={t.id}>
              <Link href={`/teams/${t.id}`} className="block h-full rounded-xl border border-border bg-surface p-5 hover:bg-surface-muted" data-team-id={t.id}>
                <span className="flex items-start justify-between gap-2">
                  <span className="font-semibold">{t.name}</span>
                  {t.stats.overdue > 0 && <Badge tone="critical">{t.stats.overdue} overdue</Badge>}
                </span>
                <span className="mt-1 block text-sm text-muted">Leader: {t.leader} · {t.memberCount} member{t.memberCount === 1 ? "" : "s"}</span>
                <span className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <span className="rounded-lg bg-surface-muted py-2"><span className="block text-lg font-semibold">{t.stats.open}</span>Open</span>
                  <span className="rounded-lg bg-surface-muted py-2"><span className="block text-lg font-semibold">{t.stats.resolved}</span>To check</span>
                  <span className="rounded-lg bg-surface-muted py-2"><span className="block text-lg font-semibold">{t.stats.closed}</span>Closed</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
