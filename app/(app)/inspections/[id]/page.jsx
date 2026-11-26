import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import InspectionActions from "@/components/inspections/InspectionActions";
import ProgressBar from "@/components/inspections/ProgressBar";
import Alert from "@/components/ui/Alert";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import { requireUser } from "@/lib/authz";
import { INSPECTION_STATUS_LABELS, getLabel } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/format";
import { getInspection } from "@/services/inspectionService";

export const metadata = { title: "Inspection drive" };

export default async function InspectionPage({ params, searchParams }) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  if (!/^INS-\d{4,}$/.test(id)) notFound();
  const d = await getInspection(user, id);
  if (!d) notFound();

  return (
    <>
      <Link href="/inspections" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All drives
      </Link>
      <PageHeader title={d.inspectionId} description={d.routeName} actions={<StatusBadge kind="inspection" value={d.status} className="text-sm" />} />
      {query.created === "1" && <Alert tone="success" className="mb-4">Drive planned. Start it when the vehicle leaves.</Alert>}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card data-testid="inspection-details">
            <h2 className="font-semibold">Progress</h2>
            <div className="mt-3"><ProgressBar percent={d.progress} label="Route progress" /></div>
            <p className="mt-2 text-sm" data-testid="inspection-km">{d.coveredKm} of {d.totalKm} km ({d.progress}%)</p>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt className="text-xs text-muted">Vehicle</dt><dd>{d.vehicle} <span className="text-muted">{d.registrationNumber}</span></dd></div>
              <div><dt className="text-xs text-muted">Officer</dt><dd>{d.officer}</dd></div>
              <div><dt className="text-xs text-muted">Scheduled for</dt><dd>{d.scheduledFor ? formatDate(d.scheduledFor) : "Not set"}</dd></div>
              <div><dt className="text-xs text-muted">Photos taken</dt><dd data-testid="inspection-images">{d.imagesCaptured}</dd></div>
              <div><dt className="text-xs text-muted">Started</dt><dd>{d.startedAt ? formatDateTime(d.startedAt) : "Not started"}</dd></div>
              <div><dt className="text-xs text-muted">Last update</dt><dd>{d.lastSyncAt ? formatDateTime(d.lastSyncAt) : "None yet"}</dd></div>
            </dl>
          </Card>

          <Card data-testid="inspection-roads">
            <h2 className="font-semibold">Route</h2>
            <ol className="mt-3 space-y-1 text-sm">
              {d.roads.map((r, i) => <li key={i}>{i + 1}. {r.name} <span className="text-muted">· {r.lengthKm} km</span></li>)}
              {d.roads.length === 0 && <li className="text-muted">The roads of this drive were not recorded.</li>}
            </ol>
          </Card>

          <Card data-testid="inspection-found">
            <h2 className="font-semibold">Potholes found <span className="text-sm font-normal text-muted">({d.foundTotal})</span></h2>
            {d.found.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{d.can.attachPhotos ? "None yet. Save a road photo from AI Detection and choose this drive to count it here." : "No potholes are linked to this drive."}</p>
            ) : (
              <ul className="mt-3 divide-y divide-border text-sm">
                {d.found.map((p) => (
                  <li key={p.potholeId} className="flex items-center justify-between gap-3 py-2">
                    <span><Link href={`/map?pothole=${p.potholeId}`} className="font-medium text-brand underline-offset-2 hover:underline">{p.potholeId}</Link> <span className="text-muted">{p.road}</span></span>
                    <span className="flex gap-1.5"><StatusBadge kind="severity" value={p.severity} /><StatusBadge kind="pothole" value={p.status} /></span>
                  </li>
                ))}
              </ul>
            )}
            {d.can.attachPhotos && <Link href="/detection" className="mt-3 inline-block text-sm font-medium text-brand underline-offset-2 hover:underline">Open AI Detection</Link>}
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <InspectionActions key={`${d.status}-${d.coveredKm}-${d.imagesCaptured}`} inspection={d} />
          <Card data-testid="inspection-timeline">
            <h2 className="font-semibold">History</h2>
            <ol className="mt-4 space-y-5 border-l border-border pl-5">
              {d.timeline.map((e, i) => (
                <li key={i} className="relative" data-status={e.status}>
                  <span className="absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-surface" aria-hidden="true" />
                  <p className="text-sm font-medium">{getLabel(INSPECTION_STATUS_LABELS, e.status)}</p>
                  {e.note && <p className="mt-0.5 text-sm text-muted">{e.note}</p>}
                  <p className="mt-0.5 text-xs text-muted">{e.by} · {formatDateTime(e.at)}</p>
                </li>
              ))}
              {d.timeline.length === 0 && <li className="text-sm text-muted">No history recorded.</li>}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
