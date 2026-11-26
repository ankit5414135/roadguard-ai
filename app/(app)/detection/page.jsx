import Link from "next/link";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import DetectionUploader from "@/components/detection/DetectionUploader";
import { requirePermission } from "@/lib/authz";
import { formatDate } from "@/lib/format";
import { PERMISSIONS } from "@/lib/permissions";
import { listScans } from "@/services/detectionService";

export const metadata = { title: "AI Detection" };

export default async function DetectionPage() {
  const user = await requirePermission(PERMISSIONS.DETECTION_RUN);
  const scans = await listScans(user);
  const seesAll = user.role === "super_admin" || user.role === "municipal_admin";

  return (
    <>
      <PageHeader
        title="AI Detection"
        description="Upload a road photo, review what was found, and save the potholes as records."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <DetectionUploader />
        </div>

        <div className="lg:col-span-3">
          <Card className="p-0!" data-testid="scan-history">
            <div className="border-b border-border p-5">
              <h2 className="font-semibold">Recent scans</h2>
              <p className="mt-0.5 text-xs text-muted">{seesAll ? "Scans by everyone, newest first." : "Your scans, newest first."}</p>
            </div>
            {scans.length === 0 ? (
              <p className="p-5 text-sm text-muted">No photos analyzed yet. Upload one to get started.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-muted">
                    <tr>
                      <th className="px-5 py-2 font-medium">Scan</th>
                      <th className="px-3 py-2 font-medium">Found</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      {seesAll && <th className="px-3 py-2 font-medium">By</th>}
                      <th className="px-5 py-2 font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {scans.map((scan) => (
                      <tr key={scan.id}>
                        <td className="px-5 py-3">
                          <Link href={`/detection/${scan.scanId}`} className="font-medium text-brand underline-offset-2 hover:underline">{scan.scanId}</Link>
                          <span className="block max-w-40 truncate text-xs text-muted">{scan.originalName}</span>
                        </td>
                        <td className="px-3 py-3">{scan.detections.length}</td>
                        <td className="px-3 py-3"><Badge tone={scan.status === "saved" ? "low" : "medium"}>{scan.status === "saved" ? "Saved" : "Not saved"}</Badge></td>
                        {seesAll && <td className="px-3 py-3">{scan.uploadedBy?.name}</td>}
                        <td className="px-5 py-3 text-muted">{formatDate(scan.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
