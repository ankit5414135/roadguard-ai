import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { analyticsQuerySchema, getFieldErrors } from "@/lib/validators";
import { getAnalytics } from "@/services/analyticsService";

// GET /api/analytics?days=30|90|180|365   (admins and officers)
export async function GET(request) {
  const { error } = await authorizeApi(PERMISSIONS.ANALYTICS_VIEW);
  if (error) return error;
  const parsed = analyticsQuerySchema.safeParse({ days: new URL(request.url).searchParams.get("days") ?? undefined });
  if (!parsed.success) return NextResponse.json({ error: "Invalid period.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  try {
    return NextResponse.json(await getAnalytics(parsed.data.days));
  } catch (err) {
    console.error("Analytics error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
