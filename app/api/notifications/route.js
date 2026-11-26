import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, notificationListSchema } from "@/lib/validators";
import { listNotifications, sweepOverdue } from "@/services/notificationService";

// GET /api/notifications?filter=all|unread&page=1&limit=15   (your own notifications)
export async function GET(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.NOTIFICATIONS_VIEW);
  if (error) return error;
  const q = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = notificationListSchema.safeParse(q);
  if (!parsed.success) return NextResponse.json({ error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  try {
    await sweepOverdue();
    return NextResponse.json(await listNotifications(user, parsed.data), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Notifications error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
