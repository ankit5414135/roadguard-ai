import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import TeamForm from "@/components/teams/TeamForm";
import { requireUser } from "@/lib/authz";
import { getTeam, getWorkerOptions } from "@/services/teamService";

export const metadata = { title: "Edit team" };

export default async function EditTeamPage({ params }) {
  const user = await requireUser();
  const { id } = await params;
  const team = await getTeam(user, id);
  if (!team) notFound();
  const workers = await getWorkerOptions();
  return (
    <>
      <Link href={`/teams/${team.id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {team.name}
      </Link>
      <PageHeader title={`Edit ${team.name}`} description="Change the name, the leader or the members." />
      <TeamForm workers={workers} team={{ id: team.id, name: team.name, leaderId: team.leaderId, memberIds: team.members.filter((m) => m.status === "active" && m.role === "field_worker").map((m) => m.id) }} />
    </>
  );
}
