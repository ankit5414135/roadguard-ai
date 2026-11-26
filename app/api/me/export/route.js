import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rateLimit";
import { exportMyData } from "@/services/accountService";

// GET /api/me/export -> a JSON file with your own data
export async function GET() {
  const { user, error } = await authorizeApi(PERMISSIONS.SETTINGS_VIEW);
  if (error) return error;
  const limit = checkRateLimit(`export:${user.id}`, { limit: 10, windowMs: 15 * 60 * 1000 });
  if (!limit.allowed) return NextResponse.json({ error: "Too many downloads. Please try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  try {
    const data = await exportMyData(user);
    return new NextResponse(JSON.stringify(data, null, 2), { headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="roadguard-my-data-${new Date().toISOString().slice(0, 10)}.json"`, "cache-control": "no-store" } });
  } catch (err) { console.error("Export error:", err); return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 }); }
}
