import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, saveDetectionSchema } from "@/lib/validators";
import { saveScanAsPotholes } from "@/services/detectionService";

// POST /api/detections/SCN-4001/save   { roadId, latitude, longitude, detections: [0, 2] }
// Creates a pothole record for each selected detection.
export async function POST(request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.DETECTION_RUN);
  if (error) return error;

  const { id } = await params;
  if (!/^SCN-\d{4,}$/.test(id)) return NextResponse.json({ error: "Scan not found." }, { status: 404 });

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = saveDetectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  }

  try {
    const result = await saveScanAsPotholes(user, id, parsed.data);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ scan: result.scan });
  } catch (err) {
    console.error("Save scan error:", err);
    return NextResponse.json({ error: "Something went wrong while saving. Please try again." }, { status: 500 });
  }
}
