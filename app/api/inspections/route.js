import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, inspectionCreateSchema, inspectionListSchema } from "@/lib/validators";
import { createInspection, listInspections } from "@/services/inspectionService";

const fail = (message, status, extra = {}) => NextResponse.json({ error: message, ...extra }, { status });

// POST /api/inspections   { vehicleId: "RV-103", roadIds: [..], scheduledFor: "2026-11-05", officerId? }
export async function POST(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.INSPECTIONS_MANAGE);
  if (error) return error;
  const body = await request.json().catch(() => null);
  const parsed = inspectionCreateSchema.safeParse(body ?? {});
  if (!parsed.success) return fail("Please fix the highlighted fields.", 400, { fieldErrors: getFieldErrors(parsed.error) });
  try {
    const result = await createInspection(user, parsed.data);
    if (result.error) return fail(result.error, result.status, { fieldErrors: result.fieldErrors });
    return NextResponse.json({ inspection: result.inspection }, { status: 201 });
  } catch (err) {
    console.error("Create inspection error:", err);
    return fail("Something went wrong while planning the drive. Please try again.", 500);
  }
}

// GET /api/inspections?status=&q=&page=
export async function GET(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.INSPECTIONS_VIEW);
  if (error) return error;
  const parsed = inspectionListSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return fail("Invalid filter.", 400, { fieldErrors: getFieldErrors(parsed.error) });
  try {
    return NextResponse.json(await listInspections(user, parsed.data));
  } catch (err) {
    console.error("List inspections error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}
