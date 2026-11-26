import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getUnreadCount, sweepOverdue } from "@/services/notificationService";

// GET /api/notifications/count -> { unread }   (the bell asks this every minute)
export async function GET() {
  const { user, error } = await authorizeApi(PERMISSIONS.NOTIFICATIONS_VIEW);
  if (error) return error;
  try {
    await sweepOverdue();
    return NextResponse.json({ unread: await getUnreadCount(user) }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Notification count error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
