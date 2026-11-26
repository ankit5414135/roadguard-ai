import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import ComplaintProgress from "@/components/complaints/ComplaintProgress";
import ComplaintTimeline from "@/components/complaints/ComplaintTimeline";
import ReviewPanel from "@/components/complaints/ReviewPanel";
import { requireUser } from "@/lib/authz";
import { COMPLAINT_CATEGORY_LABELS, getLabel } from "@/lib/constants";
import { formatDateTime, formatWardNumber } from "@/lib/format";
import { can, PERMISSIONS } from "@/lib/permissions";
import { getComplaint } from "@/services/complaintService";

export const metadata = { title: "Complaint" };

const CITIZEN_VISIBLE_POTHOLE = ["confirmed", "assigned", "in_progress", "repaired"];

export default async function ComplaintPage({ params, searchParams }) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  if (!/^CMP-\d{4,}$/.test(id)) notFound();

  const complaint = await getComplaint(user, id);
  if (!complaint) notFound(); // also shown when it belongs to someone else

  const staff = can(user.role, PERMISSIONS.COMPLAINTS_VIEWALL);
  const canReview = can(user.role, PERMISSIONS.COMPLAINTS_REVIEW) && complaint.status === "under_review";
  const potholeLinkable = complaint.pothole && (staff || CITIZEN_VISIBLE_POTHOLE.includes(complaint.pothole.status));

  return (
    <>
      <Link href="/complaints" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All complaints
      </Link>
      <PageHeader
        title={complaint.complaintId}
        description={`${getLabel(COMPLAINT_CATEGORY_LABELS, complaint.category)} · reported ${formatDateTime(complaint.createdAt)}`}
        actions={<StatusBadge kind="complaint" value={complaint.status} className="text-sm" />}
      />

      {query.created === "1" && (
        <Alert tone="success" className="mb-4">Thank you. Your complaint was sent. You can follow its progress on this page.</Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <ComplaintProgress status={complaint.status} />

          <Card data-testid="complaint-details">
            <h2 className="font-semibold">Details</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm" data-testid="complaint-description">{complaint.description}</p>

            {complaint.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={complaint.image} alt={`Photo for complaint ${complaint.complaintId}`} className="mt-4 max-h-96 w-full rounded-lg border border-border object-contain" data-testid="complaint-photo" />
            )}

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt className="text-xs text-muted">Road</dt><dd>{complaint.roadName || "Not matched yet"}</dd></div>
              <div><dt className="text-xs text-muted">Ward</dt><dd>{complaint.wardNumber ? `${formatWardNumber(complaint.wardNumber)} · ${complaint.wardName}` : "Not matched yet"}</dd></div>
              <div className="col-span-2">
                <dt className="text-xs text-muted">Location</dt>
                <dd>
                  {complaint.latitude}, {complaint.longitude}{" "}
                  <a href={`https://www.google.com/maps?q=${complaint.latitude},${complaint.longitude}`} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 font-medium text-brand underline-offset-2 hover:underline">
                    Open in Google Maps <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </dd>
              </div>
              {complaint.reporter && <div><dt className="text-xs text-muted">Reported by</dt><dd>{complaint.reporter.name}</dd></div>}
              <div>
                <dt className="text-xs text-muted">Severity</dt>
                <dd>{complaint.severity ? <span className="inline-flex items-center gap-2"><StatusBadge kind="severity" value={complaint.severity} />{complaint.aiConfidence != null && <span className="text-xs text-muted">{complaint.aiConfidence}% detector confidence</span>}</span> : "Not assessed yet"}</dd>
              </div>
            </dl>
          </Card>

          {complaint.pothole && (
            <Card data-testid="linked-pothole">
              <h2 className="font-semibold">Pothole record</h2>
              <p className="mt-2 text-sm">
                This complaint is linked to <span className="font-medium">{complaint.pothole.potholeId}</span> <Badge tone="brand">{complaint.pothole.status.replace("_", " ")}</Badge>
              </p>
              {complaint.ticket && (
                <p className="mt-2 text-sm" data-testid="complaint-ticket">
                  Repair ticket <Link href={`/tickets/${complaint.ticket.ticketId}`} className="font-medium text-brand underline-offset-2 hover:underline">{complaint.ticket.ticketId}</Link>{" "}
                  <StatusBadge kind="ticket" value={complaint.ticket.status} />
                </p>
              )}
              {complaint.canOpenTicket && (
                <Link href={`/tickets/new?pothole=${complaint.pothole.potholeId}`} className="mt-2 mr-4 inline-block text-sm font-medium text-brand underline-offset-2 hover:underline" data-testid="open-ticket-link">
                  Open a repair ticket
                </Link>
              )}
              {potholeLinkable && (
                <Link href={`/map?pothole=${complaint.pothole.potholeId}`} className="mt-2 inline-block text-sm font-medium text-brand underline-offset-2 hover:underline">
                  See it on the map
                </Link>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          {canReview && <ReviewPanel complaint={complaint} />}
          <ComplaintTimeline timeline={complaint.timeline} />
        </div>
      </div>
    </>
  );
}
