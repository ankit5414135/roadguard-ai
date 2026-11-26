import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { signOutEverywhere } from "@/services/accountService";

// DELETE /api/me/sessions -> every sign-in of yours (every device, including this one) stops working
export async function DELETE() {
  const { user, error } = await authorizeApi(PERMISSIONS.SETTINGS_VIEW);
  if (error) return error;
  try {
    const r = await signOutEverywhere(user);
    return NextResponse.json(r.body, { status: r.status });
  } catch (err) { console.error("Sign out everywhere error:", err); return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 }); }
}
