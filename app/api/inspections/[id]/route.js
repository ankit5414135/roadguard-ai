import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, inspectionActionSchema } from "@/lib/validators";
import { applyInspectionAction, getInspection } from "@/services/inspectionService";

const fail = (message, status, extra = {}) => NextResponse.json({ error: message, ...extra }, { status });
const ID = /^INS-\d{4,}$/;

export async function GET(_request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.INSPECTIONS_VIEW);
  if (error) return error;
  const { id } = await params;
  if (!ID.test(id)) return fail("Inspection not found.", 404);
  try {
    const inspection = await getInspection(user, id);
    return inspection ? NextResponse.json({ inspection }) : fail("Inspection not found.", 404);
  } catch (err) {
    console.error("Get inspection error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}

// PATCH /api/inspections/INS-2001   { action: start | progress | complete | cancel, coveredKm?, imagesCaptured?, note? }
export async function PATCH(request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.INSPECTIONS_MANAGE);
  if (error) return error;
  const { id } = await params;
  if (!ID.test(id)) return fail("Inspection not found.", 404);
  const body = await request.json().catch(() => null);
  const parsed = inspectionActionSchema.safeParse(body ?? {});
  if (!parsed.success) return fail("Please fix the highlighted fields.", 400, { fieldErrors: getFieldErrors(parsed.error) });
  try {
    const result = await applyInspectionAction(user, id, parsed.data);
    if (result.error) return fail(result.error, result.status, { fieldErrors: result.fieldErrors });
    return NextResponse.json({ inspection: result.inspection });
  } catch (err) {
    console.error("Inspection action error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}
