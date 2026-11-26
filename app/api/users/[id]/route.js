import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, updateUserSchema } from "@/lib/validators";
import { deleteUser, getUserDetail, updateUser } from "@/services/userService";

// The order inside every handler is always the same:
//   1) are you logged in?  2) do you have the permission?  3) is the input valid?  4) business rules
// Steps 1 and 2 happen in authorizeApi(). Step 4 lives in userService.

// GET /api/users/:id  -> one account with its links (teams, tickets ...) and what you may do with it
export async function GET(_request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.USERS_VIEW);
  if (error) return error;
  const { id } = await params;
  try {
    const detail = await getUserDetail(user, id);
    return detail ? NextResponse.json(detail) : NextResponse.json({ error: "User not found." }, { status: 404 });
  } catch (err) {
    console.error("Get user error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

// PATCH /api/users/:id  { name?, phone?, role?, status?, password? }
export async function PATCH(request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.USERS_MANAGE);
  if (error) return error;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input.", fieldErrors: getFieldErrors(parsed.error) },
      { status: 400 }
    );
  }

  try {
    const { id } = await params; // in Next.js 15, params is a Promise
    const result = await updateUser(user, id, parsed.data);
    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Update user error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

// DELETE /api/users/:id  (only roles with the users.delete permission: Super Admin)
export async function DELETE(_request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.USERS_DELETE);
  if (error) return error;

  try {
    const { id } = await params;
    const result = await deleteUser(user, id);
    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Delete user error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
