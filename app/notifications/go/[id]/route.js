import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/authz";
import { openNotification } from "@/services/notificationService";

// GET /notifications/go/<id>: marks YOUR notification as read, then opens the page it points to.
// It is a plain link (no JavaScript needed). Only internal pages are ever redirected to.
export async function GET(request, { params }) {
  const session = await getSessionUser();
  if (session.state !== "ok") return NextResponse.redirect(new URL("/login", request.url));
  const { id } = await params;
  const link = await openNotification(session.user, id).catch(() => null);
  return NextResponse.redirect(new URL(link || "/notifications", request.url));
}
