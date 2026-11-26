import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getScan } from "@/services/detectionService";

// GET /api/detections/SCN-4001
export async function GET(_request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.DETECTION_RUN);
  if (error) return error;

  const { id } = await params;
  if (!/^SCN-\d{4,}$/.test(id)) return NextResponse.json({ error: "Scan not found." }, { status: 404 });

  try {
    const scan = await getScan(user, id);
    if (!scan) return NextResponse.json({ error: "Scan not found." }, { status: 404 });
    return NextResponse.json({ scan });
  } catch (err) {
    console.error("Get scan error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
