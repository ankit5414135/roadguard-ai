import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, ticketActionSchema } from "@/lib/validators";
import { applyTicketAction, getTicket } from "@/services/ticketService";

const fail = (message, status, extra = {}) => NextResponse.json({ error: message, ...extra }, { status });
const ID = /^TKT-\d{4,}$/;

export async function GET(_request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.TICKETS_VIEW);
  if (error) return error;
  const { id } = await params;
  if (!ID.test(id)) return fail("Ticket not found.", 404);
  try {
    const ticket = await getTicket(user, id);
    return ticket ? NextResponse.json({ ticket }) : fail("Ticket not found.", 404);
  } catch (err) {
    console.error("Get ticket error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}

// PATCH /api/tickets/TKT-3001   { action: assign | start | hold | resume | resolve | verify | reject | note, ... }
// Who may do which action is decided in services/ticketService.js (permission, then "is it your ticket", then the current status).
export async function PATCH(request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.TICKETS_VIEW);
  if (error) return error;
  const { id } = await params;
  if (!ID.test(id)) return fail("Ticket not found.", 404);

  const body = await request.json().catch(() => null);
  const parsed = ticketActionSchema.safeParse(body ?? {});
  if (!parsed.success) return fail("Please fix the highlighted fields.", 400, { fieldErrors: getFieldErrors(parsed.error) });

  try {
    const result = await applyTicketAction(user, id, parsed.data);
    if (result.error) return fail(result.error, result.status, { fieldErrors: result.fieldErrors });
    return NextResponse.json({ ticket: result.ticket });
  } catch (err) {
    console.error("Ticket action error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}
