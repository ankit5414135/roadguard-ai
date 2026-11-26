import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, profileSchema } from "@/lib/validators";
import { getAccount, updateProfile } from "@/services/accountService";

const serverError = (err, what) => { console.error(what, err); return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 }); };

// GET /api/me -> your own account
export async function GET() {
  const { user, error } = await authorizeApi(PERMISSIONS.SETTINGS_VIEW);
  if (error) return error;
  try {
    const account = await getAccount(user);
    return account ? NextResponse.json({ account }, { headers: { "cache-control": "no-store" } }) : NextResponse.json({ error: "Account not found." }, { status: 404 });
  } catch (err) { return serverError(err, "Account error:"); }
}

// PATCH /api/me   { name?, phone? }   (email, role and status can not be changed here)
export async function PATCH(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.SETTINGS_VIEW);
  if (error) return error;
  const body = await request.json().catch(() => null);
  // Pick the two allowed fields only: anything else in the body (role, status ...) is ignored
  const parsed = profileSchema.safeParse({ name: body?.name, phone: body?.phone });
  if (!parsed.success) return NextResponse.json({ error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  try {
    const r = await updateProfile(user, parsed.data);
    return NextResponse.json(r.body, { status: r.status });
  } catch (err) { return serverError(err, "Profile update error:"); }
}
