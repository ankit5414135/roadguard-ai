import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import ScanResult from "@/components/detection/ScanResult";
import { requirePermission } from "@/lib/authz";
import { connectDB } from "@/lib/db";
import { PERMISSIONS } from "@/lib/permissions";
import { getScan } from "@/services/detectionService";
import { getAttachableDrives } from "@/services/inspectionService";
import { Road } from "@/models";

export const metadata = { title: "Detection result" };

export default async function ScanPage({ params }) {
  const user = await requirePermission(PERMISSIONS.DETECTION_RUN);
  const { id } = await params;
  if (!/^SCN-\d{4,}$/.test(id)) notFound();

  const scan = await getScan(user, id);
  if (!scan) notFound(); // also shown when the scan belongs to someone else

  await connectDB();
  const roads = await Road.find().populate("ward", "number").sort({ name: 1 }).lean();
  const roadOptions = roads.map((r) => ({ id: String(r._id), name: r.name, ward: r.ward?.number, latitude: r.latitude, longitude: r.longitude }));

  const drives = scan.status === "analyzed" ? await getAttachableDrives(user) : [];

  return (
    <>
      <Link href="/detection" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All scans
      </Link>
      <PageHeader title={`Scan ${scan.scanId}`} description="Review the detections, then save the real ones as pothole records." />
      <ScanResult scan={scan} roads={roadOptions} drives={drives} />
    </>
  );
}
