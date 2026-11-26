import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, vehicleCreateSchema } from "@/lib/validators";
import { createVehicle, listVehicles } from "@/services/inspectionService";

const fail = (message, status, extra = {}) => NextResponse.json({ error: message, ...extra }, { status });

export async function GET() {
  const { error } = await authorizeApi(PERMISSIONS.VEHICLES_VIEW);
  if (error) return error;
  try {
    return NextResponse.json(await listVehicles());
  } catch (err) {
    console.error("List vehicles error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}

// POST /api/vehicles   { registrationNumber, status?, assignedOfficerId? }   (admins)
export async function POST(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.VEHICLES_MANAGE);
  if (error) return error;
  const body = await request.json().catch(() => null);
  const parsed = vehicleCreateSchema.safeParse(body ?? {});
  if (!parsed.success) return fail("Please fix the highlighted fields.", 400, { fieldErrors: getFieldErrors(parsed.error) });
  try {
    const result = await createVehicle(user, parsed.data);
    if (result.error) return fail(result.error, result.status, { fieldErrors: result.fieldErrors });
    return NextResponse.json({ vehicle: result.vehicle }, { status: 201 });
  } catch (err) {
    console.error("Create vehicle error:", err);
    return fail("Something went wrong while adding the vehicle. Please try again.", 500);
  }
}
