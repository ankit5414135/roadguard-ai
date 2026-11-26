import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, teamSchema } from "@/lib/validators";
import { deleteTeam, getTeam, updateTeam } from "@/services/teamService";

const fail = (message, status, extra = {}) => NextResponse.json({ error: message, ...extra }, { status });
const ID = /^[0-9a-fA-F]{24}$/;

export async function GET(_request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.TEAMS_VIEW);
  if (error) return error;
  const { id } = await params;
  if (!ID.test(id)) return fail("Team not found.", 404);
  try {
    const team = await getTeam(user, id);
    return team ? NextResponse.json({ team }) : fail("Team not found.", 404);
  } catch (err) {
    console.error("Get team error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}

// PATCH /api/teams/:id   { name, leaderId, memberIds }   (admins)
export async function PATCH(request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.TEAMS_MANAGE);
  if (error) return error;
  const { id } = await params;
  if (!ID.test(id)) return fail("Team not found.", 404);
  const body = await request.json().catch(() => null);
  const parsed = teamSchema.safeParse(body ?? {});
  if (!parsed.success) return fail("Please fix the highlighted fields.", 400, { fieldErrors: getFieldErrors(parsed.error) });
  try {
    const result = await updateTeam(user, id, parsed.data);
    if (result.error) return fail(result.error, result.status, { fieldErrors: result.fieldErrors });
    return NextResponse.json({ team: result.team });
  } catch (err) {
    console.error("Update team error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}

export async function DELETE(_request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.TEAMS_MANAGE);
  if (error) return error;
  const { id } = await params;
  if (!ID.test(id)) return fail("Team not found.", 404);
  try {
    const result = await deleteTeam(user, id);
    if (result.error) return fail(result.error, result.status);
    return NextResponse.json({ message: "Team deleted." });
  } catch (err) {
    console.error("Delete team error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}
