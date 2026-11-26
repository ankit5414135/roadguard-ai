import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, notificationPatchSchema } from "@/lib/validators";
import { setRead } from "@/services/notificationService";

// PATCH /api/notifications/<id>   { read: true | false }   (only your own; anything else is a 404)
export async function PATCH(request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.NOTIFICATIONS_VIEW);
  if (error) return error;
  const { id } = await params;
  const parsed = notificationPatchSchema.safeParse((await request.json().catch(() => null)) ?? {});
  if (!parsed.success) return NextResponse.json({ error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  try {
    const item = await setRead(user, id, parsed.data.read);
    return item ? NextResponse.json({ notification: item }) : NextResponse.json({ error: "Notification not found." }, { status: 404 });
  } catch (err) {
    console.error("Notification update error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
