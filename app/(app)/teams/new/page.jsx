import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import TeamForm from "@/components/teams/TeamForm";
import { getWorkerOptions } from "@/services/teamService";

export const metadata = { title: "New team" };

export default async function NewTeamPage() {
  const workers = await getWorkerOptions();
  return (
    <>
      <Link href="/teams" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All teams
      </Link>
      <PageHeader title="Create a repair team" description="Choose a leader and the other members from the active field workers." />
      <TeamForm workers={workers} />
    </>
  );
}
