import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, teamSchema } from "@/lib/validators";
import { createTeam, listTeams } from "@/services/teamService";

const fail = (message, status, extra = {}) => NextResponse.json({ error: message, ...extra }, { status });

export async function GET() {
  const { user, error } = await authorizeApi(PERMISSIONS.TEAMS_VIEW);
  if (error) return error;
  try {
    return NextResponse.json({ teams: await listTeams(user) });
  } catch (err) {
    console.error("List teams error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}

// POST /api/teams   { name, leaderId, memberIds: [] }   (admins)
export async function POST(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.TEAMS_MANAGE);
  if (error) return error;
  const body = await request.json().catch(() => null);
  const parsed = teamSchema.safeParse(body ?? {});
  if (!parsed.success) return fail("Please fix the highlighted fields.", 400, { fieldErrors: getFieldErrors(parsed.error) });
  try {
    const result = await createTeam(user, parsed.data);
    if (result.error) return fail(result.error, result.status, { fieldErrors: result.fieldErrors });
    return NextResponse.json({ team: result.team }, { status: 201 });
  } catch (err) {
    console.error("Create team error:", err);
    return fail("Something went wrong while creating the team. Please try again.", 500);
  }
}
