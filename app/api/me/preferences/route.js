import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, preferencesSchema } from "@/lib/validators";
import { savePreferences } from "@/services/accountService";

// PATCH /api/me/preferences   { mutedTypes: ["ticket_overdue", ...] }  -> hide these notification types
export async function PATCH(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.SETTINGS_VIEW);
  if (error) return error;
  const parsed = preferencesSchema.safeParse((await request.json().catch(() => null)) ?? {});
  if (!parsed.success) return NextResponse.json({ error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  try {
    const r = await savePreferences(user, parsed.data);
    return NextResponse.json(r.body, { status: r.status });
  } catch (err) { console.error("Preferences error:", err); return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 }); }
}
