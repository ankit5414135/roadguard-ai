import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, reviewPotholeSchema } from "@/lib/validators";
import { reviewPothole } from "@/services/mapService";

// PATCH /api/potholes/PTH-1031/review   { "decision": "confirm" | "reject" }
export async function PATCH(request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.POTHOLES_REVIEW);
  if (error) return error;

  const { id } = await params;
  if (!/^PTH-\d{4,}$/.test(id)) return NextResponse.json({ error: "Pothole not found." }, { status: 404 });

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = reviewPotholeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid decision.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });

  try {
    const result = await reviewPothole(user, id, parsed.data.decision);
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ pothole: result.pothole });
  } catch (err) {
    console.error("Review pothole error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
