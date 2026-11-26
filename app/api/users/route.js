import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, createUserSchema } from "@/lib/validators";
import { createUser, listUsers } from "@/services/userService";

// GET /api/users  -> list accounts (needs the users.view permission)
export async function GET() {
  const { user, error } = await authorizeApi(PERMISSIONS.USERS_VIEW);
  if (error) return error;

  try {
    const users = await listUsers(user);
    return NextResponse.json({ users });
  } catch (err) {
    console.error("List users error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

// POST /api/users  { name, email, phone?, role, password, status? }
// An admin creates an account with a temporary password. Only roles ranked below the admin can be created.
export async function POST(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.USERS_MANAGE);
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  }

  try {
    const result = await createUser(user, parsed.data);
    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Create user error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
