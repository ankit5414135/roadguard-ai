import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rateLimit";
import { changePasswordSchema, getFieldErrors } from "@/lib/validators";
import { changePassword } from "@/services/accountService";

// POST /api/me/password   { currentPassword, newPassword, confirmPassword }
export async function POST(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.SETTINGS_VIEW);
  if (error) return error;
  const body = await request.json().catch(() => null);
  const parsed = changePasswordSchema.safeParse(body ?? {});
  if (!parsed.success) return NextResponse.json({ error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  // 5 tries per 15 minutes: stops someone at an unlocked computer from guessing the current password
  const limit = checkRateLimit(`pwchange:${user.id}`, { limit: 5, windowMs: 15 * 60 * 1000 });
  if (!limit.allowed) return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  try {
    const r = await changePassword(user, parsed.data);
    return NextResponse.json(r.body, { status: r.status });
  } catch (err) { console.error("Password change error:", err); return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 }); }
}
