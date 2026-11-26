import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getComplaint } from "@/services/complaintService";

// GET /api/complaints/CMP-1001   (your own, or any if you are staff)
export async function GET(_request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.COMPLAINTS_VIEW);
  if (error) return error;

  const { id } = await params;
  if (!/^CMP-\d{4,}$/.test(id)) return NextResponse.json({ error: "Complaint not found." }, { status: 404 });

  try {
    const complaint = await getComplaint(user, id);
    if (!complaint) return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
    return NextResponse.json({ complaint });
  } catch (err) {
    console.error("Get complaint error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
