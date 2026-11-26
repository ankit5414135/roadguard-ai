import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, mapFilterSchema } from "@/lib/validators";
import { getMapPotholes } from "@/services/mapService";

// GET /api/map/potholes?severity=critical,high&status=confirmed&ward=8&road=<id>&q=PTH-10&days=30
// What you get back depends on your role: field workers and citizens never receive unreviewed or rejected potholes.
export async function GET(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.MAP_VIEW);
  if (error) return error;

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = mapFilterSchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid filter.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  }

  try {
    return NextResponse.json(await getMapPotholes(user, parsed.data));
  } catch (err) {
    console.error("Map potholes error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
