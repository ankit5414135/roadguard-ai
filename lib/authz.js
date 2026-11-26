// Server-side authorization helpers. Pages and API routes call these.
//
// IMPORTANT: we do NOT trust the role stored inside the login cookie, because it can be out of
// date (an admin may have changed the role or disabled the account after the user logged in).
// So every check loads the user from the database again. The cookie only tells us WHO you are.

import { cache } from "react";
import { forbidden, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { can } from "@/lib/permissions";

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

// cache() makes this run only once per request, even if the layout and the page both call it.
export const getSessionUser = cache(async () => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id || !OBJECT_ID.test(id)) return { state: "anonymous" };

  await connectDB();
  const doc = await User.findById(id).select("name email role status sessionsValidAfter").lean();

  // Deleted or disabled since login: the old cookie must stop working.
  if (!doc || doc.status !== "active") return { state: "revoked", reason: "inactive" };

  // Password changed, or "sign out everywhere" used, after this sign-in started.
  if (doc.sessionsValidAfter && !(Number(session.user.loginAt) >= doc.sessionsValidAfter.getTime())) return { state: "revoked", reason: "sessions" };

  return {
    state: "ok",
    user: { id: doc._id.toString(), name: doc.name, email: doc.email, role: doc.role },
  };
});

// ---------- For pages (server components) ----------

export async function requireUser() {
  const result = await getSessionUser();
  if (result.state === "anonymous") redirect("/login");
  if (result.state === "revoked") redirect(result.reason === "sessions" ? "/api/auth/end-session?reason=sessions" : "/api/auth/end-session");
  return result.user;
}

// Put this at the top of any page that needs a permission. It shows the 403 page otherwise.
export async function requirePermission(permission) {
  const user = await requireUser();
  if (!can(user.role, permission)) forbidden();
  return user;
}

// ---------- For API routes ----------

// Usage inside a route handler:
//   const { user, error } = await authorizeApi(PERMISSIONS.USERS_VIEW);
//   if (error) return error;
export async function authorizeApi(permission) {
  const result = await getSessionUser();

  if (result.state === "anonymous") {
    return { error: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }
  if (result.state === "revoked") {
    return { error: NextResponse.json({ error: result.reason === "sessions" ? "Your sign-in is no longer valid. Please sign in again." : "Your account is no longer active." }, { status: 401 }) };
  }
  if (permission && !can(result.user.role, permission)) {
    return { error: NextResponse.json({ error: "You do not have permission to do this." }, { status: 403 }) };
  }
  return { user: result.user };
}
