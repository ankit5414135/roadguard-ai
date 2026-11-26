import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { complaintReviewSchema, getFieldErrors } from "@/lib/validators";
import { reviewComplaint } from "@/services/complaintService";

// PATCH /api/complaints/CMP-1001/review   { action: "verify" | "reject", severity?, note? }
export async function PATCH(request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.COMPLAINTS_REVIEW);
  if (error) return error;

  const { id } = await params;
  if (!/^CMP-\d{4,}$/.test(id)) return NextResponse.json({ error: "Complaint not found." }, { status: 404 });

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = complaintReviewSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });

  try {
    const result = await reviewComplaint(user, id, parsed.data);
    if (result.error) return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status });
    return NextResponse.json({ complaint: result.complaint });
  } catch (err) {
    console.error("Review complaint error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
