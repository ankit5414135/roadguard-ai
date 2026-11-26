import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import TicketForm from "@/components/tickets/TicketForm";
import { getPotholesAwaitingTicket } from "@/services/ticketService";

export const metadata = { title: "New ticket" };

export default async function NewTicketPage({ searchParams }) {
  const params = await searchParams;
  const potholes = await getPotholesAwaitingTicket();
  const initial = typeof params.pothole === "string" ? params.pothole : "";
  return (
    <>
      <Link href="/tickets" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All tickets
      </Link>
      <PageHeader title="Open a repair ticket" description="A ticket is a repair job for one confirmed pothole. After opening it, assign a team." />
      <TicketForm potholes={potholes} initialPotholeId={initial} />
    </>
  );
}
