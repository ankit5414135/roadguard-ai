import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, vehicleUpdateSchema } from "@/lib/validators";
import { updateVehicle } from "@/services/inspectionService";

const fail = (message, status, extra = {}) => NextResponse.json({ error: message, ...extra }, { status });

// PATCH /api/vehicles/RV-103   { registrationNumber?, status?, assignedOfficerId? ("none" clears it) }   (admins)
export async function PATCH(request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.VEHICLES_MANAGE);
  if (error) return error;
  const { id } = await params;
  if (!/^[A-Za-z0-9-]{2,20}$/.test(id)) return fail("Vehicle not found.", 404);
  const body = await request.json().catch(() => null);
  const parsed = vehicleUpdateSchema.safeParse(body ?? {});
  if (!parsed.success) return fail("Please fix the highlighted fields.", 400, { fieldErrors: getFieldErrors(parsed.error) });
  try {
    const result = await updateVehicle(user, id, parsed.data);
    if (result.error) return fail(result.error, result.status, { fieldErrors: result.fieldErrors });
    return NextResponse.json({ vehicle: result.vehicle });
  } catch (err) {
    console.error("Update vehicle error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}
