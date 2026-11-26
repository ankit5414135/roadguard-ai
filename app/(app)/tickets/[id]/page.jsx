import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import TicketActions from "@/components/tickets/TicketActions";
import TicketProgress from "@/components/tickets/TicketProgress";
import TicketTimeline from "@/components/tickets/TicketTimeline";
import { requireUser } from "@/lib/authz";
import { dueLabel, formatDateTime, formatRupees, formatWardNumber } from "@/lib/format";
import { can, PERMISSIONS } from "@/lib/permissions";
import { getAssignableTeams, getTicket } from "@/services/ticketService";

export const metadata = { title: "Ticket" };

export default async function TicketPage({ params, searchParams }) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  if (!/^TKT-\d{4,}$/.test(id)) notFound();

  const ticket = await getTicket(user, id);
  if (!ticket) notFound(); // also shown when it belongs to another team

  const staff = can(user.role, PERMISSIONS.TICKETS_VIEWALL);
  const teams = ticket.can.assign ? await getAssignableTeams() : [];
  const nothingToDo = !Object.values(ticket.can).some(Boolean);

  return (
    <>
      <Link href="/tickets" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All tickets
      </Link>
      <PageHeader
        title={ticket.ticketId}
        description={ticket.issue}
        actions={<><StatusBadge kind="ticket" value={ticket.status} className="text-sm" />{ticket.overdue && <Badge tone="critical" className="text-sm">Overdue</Badge>}</>}
      />

      {query.created === "1" && <Alert tone="success" className="mb-4">Ticket opened. Assign a team below so the repair can start.</Alert>}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <TicketProgress status={ticket.status} />

          <Card data-testid="ticket-details">
            <h2 className="font-semibold">Details</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt className="text-xs text-muted">Road</dt><dd>{ticket.roadName || "Unknown road"}</dd></div>
              <div><dt className="text-xs text-muted">Ward</dt><dd>{ticket.ward ? `${formatWardNumber(ticket.ward.number)} · ${ticket.ward.name}` : "Unknown"}</dd></div>
              <div><dt className="text-xs text-muted">Priority</dt><dd><StatusBadge kind="severity" value={ticket.priority} /></dd></div>
              <div><dt className="text-xs text-muted">Due</dt><dd>{ticket.dueDate ? `${formatDateTime(ticket.dueDate)}${ticket.status === "closed" ? "" : ` (${dueLabel(ticket.dueDate)})`}` : "Not set"}</dd></div>
              <div><dt className="text-xs text-muted">Team</dt><dd data-testid="ticket-team">{ticket.team || "Not assigned yet"}</dd></div>
              <div><dt className="text-xs text-muted">Worker</dt><dd data-testid="ticket-worker">{ticket.worker || "Not assigned yet"}</dd></div>
              {ticket.repairCost !== null && <div><dt className="text-xs text-muted">Repair cost</dt><dd>{formatRupees(ticket.repairCost)}</dd></div>}
              <div className="col-span-2">
                <dt className="text-xs text-muted">Location</dt>
                <dd>
                  {ticket.latitude}, {ticket.longitude}{" "}
                  <a href={`https://www.google.com/maps?q=${ticket.latitude},${ticket.longitude}`} target="_blank" rel="noopener noreferrer" className="ml-2 font-medium text-brand underline-offset-2 hover:underline">Open in Google Maps</a>
                </dd>
              </div>
            </dl>

            {(ticket.beforePhoto || ticket.afterPhoto) && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[["Before", ticket.beforePhoto, "ticket-before"], ["After", ticket.afterPhoto, "ticket-after"]].map(([label, src, testId]) => src && (
                  <figure key={label}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`${label} the repair, ${ticket.ticketId}`} className="max-h-64 w-full rounded-lg border border-border object-contain" data-testid={testId} />
                    <figcaption className="mt-1 text-xs text-muted">{label}</figcaption>
                  </figure>
                ))}
              </div>
            )}
          </Card>

          <Card data-testid="ticket-links">
            <h2 className="font-semibold">Linked records</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {ticket.pothole && (
                <li>
                  Pothole{" "}
                  {staff || ["confirmed", "assigned", "in_progress", "repaired"].includes(ticket.pothole.status) ? (
                    <Link href={`/map?pothole=${ticket.pothole.potholeId}`} className="font-medium text-brand underline-offset-2 hover:underline">{ticket.pothole.potholeId}</Link>
                  ) : <span className="font-medium">{ticket.pothole.potholeId}</span>}{" "}
                  <StatusBadge kind="pothole" value={ticket.pothole.status} />
                </li>
              )}
              {ticket.complaint && staff && (
                <li>Complaint <Link href={`/complaints/${ticket.complaint.complaintId}`} className="font-medium text-brand underline-offset-2 hover:underline">{ticket.complaint.complaintId}</Link></li>
              )}
              {ticket.complaint && !staff && <li>Reported by a citizen complaint ({ticket.complaint.complaintId})</li>}
              {!ticket.pothole && !ticket.complaint && <li className="text-muted">No linked records.</li>}
            </ul>
          </Card>

          {ticket.notes.length > 0 && (
            <Card data-testid="ticket-notes">
              <h2 className="font-semibold">Notes</h2>
              <ul className="mt-3 space-y-3 text-sm">
                {ticket.notes.map((n, i) => (
                  <li key={i}>
                    <p>{n.text}</p>
                    <p className="text-xs text-muted">{n.by} · {formatDateTime(n.at)}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          <TicketActions ticket={ticket} teams={teams} />
          {nothingToDo && (
            <Card><p className="text-sm text-muted" data-testid="no-actions">
              {ticket.status === "closed" ? "This ticket is closed. Nothing more to do." : "There is nothing for you to do on this ticket right now."}
            </p></Card>
          )}
          <TicketTimeline timeline={ticket.timeline} />
        </div>
      </div>
    </>
  );
}
