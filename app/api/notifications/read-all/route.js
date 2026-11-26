import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { markAllRead } from "@/services/notificationService";

// POST /api/notifications/read-all -> marks all of YOUR notifications as read
export async function POST() {
  const { user, error } = await authorizeApi(PERMISSIONS.NOTIFICATIONS_VIEW);
  if (error) return error;
  try {
    return NextResponse.json(await markAllRead(user));
  } catch (err) {
    console.error("Mark all read error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
