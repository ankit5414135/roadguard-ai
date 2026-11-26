import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import InspectionForm from "@/components/inspections/InspectionForm";
import PageHeader from "@/components/ui/PageHeader";
import { requireUser } from "@/lib/authz";
import { getPlanningOptions } from "@/services/inspectionService";

export const metadata = { title: "Plan a drive" };

export default async function NewInspectionPage() {
  const user = await requireUser();
  const options = await getPlanningOptions(user);
  const today = new Date().toISOString().slice(0, 10); // computed on the server and passed down, so the form never differs between server and browser
  return (
    <>
      <Link href="/inspections" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All drives
      </Link>
      <PageHeader title="Plan an inspection drive" description="Choose a vehicle and the roads to cover. The distance is worked out from the road lengths." />
      <InspectionForm {...options} isAdmin={user.role === "super_admin" || user.role === "municipal_admin"} today={today} />
    </>
  );
}
