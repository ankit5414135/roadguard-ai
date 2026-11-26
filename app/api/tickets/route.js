import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { getFieldErrors, ticketCreateSchema, ticketListSchema } from "@/lib/validators";
import { createTicket, listTickets } from "@/services/ticketService";

const fail = (message, status, extra = {}) => NextResponse.json({ error: message, ...extra }, { status });

// POST /api/tickets   { potholeId, priority?, note? }   opens a repair ticket for a confirmed pothole
export async function POST(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.TICKETS_CREATE);
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = ticketCreateSchema.safeParse(body ?? {});
  if (!parsed.success) return fail("Please fix the highlighted fields.", 400, { fieldErrors: getFieldErrors(parsed.error) });

  try {
    const result = await createTicket(user, parsed.data);
    if (result.error) return fail(result.error, result.status, { fieldErrors: result.fieldErrors });
    return NextResponse.json({ ticket: result.ticket }, { status: 201 });
  } catch (err) {
    console.error("Create ticket error:", err);
    return fail("Something went wrong while opening the ticket. Please try again.", 500);
  }
}

// GET /api/tickets?status=&priority=&q=&overdue=1&page=   staff get every ticket, field workers get their own and their team's
export async function GET(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.TICKETS_VIEW);
  if (error) return error;

  const parsed = ticketListSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return fail("Invalid filter.", 400, { fieldErrors: getFieldErrors(parsed.error) });

  try {
    return NextResponse.json(await listTickets(user, parsed.data));
  } catch (err) {
    console.error("List tickets error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}
