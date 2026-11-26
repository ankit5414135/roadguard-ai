import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rateLimit";
import { chatSchema, getFieldErrors } from "@/lib/validators";
import { ask, clearConversation, getConversation } from "@/services/chatService";

const fail = (message, status, extra = {}, headers) => NextResponse.json({ error: message, ...extra }, { status, headers });

// GET /api/chat -> the saved conversation and the questions to suggest for this role
export async function GET() {
  const { user, error } = await authorizeApi(PERMISSIONS.CHAT_USE);
  if (error) return error;
  try { return NextResponse.json(await getConversation(user)); } catch (err) { console.error("Chat load error:", err); return fail("Something went wrong. Please try again.", 500); }
}

// POST /api/chat   { message, page? } -> { reply: { role, content, links }, suggestions }
export async function POST(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.CHAT_USE);
  if (error) return error;
  const body = await request.json().catch(() => null);
  const parsed = chatSchema.safeParse(body ?? {});
  if (!parsed.success) return fail("Please fix the highlighted fields.", 400, { fieldErrors: getFieldErrors(parsed.error) });
  // After validation, so typing mistakes do not use up the allowance
  const limit = checkRateLimit(`chat:${user.id}`, { limit: 20, windowMs: 60_000 });
  if (!limit.allowed) return fail("You are asking too quickly. Wait a moment and try again.", 429, {}, { "Retry-After": String(limit.retryAfterSeconds) });
  try { return NextResponse.json(await ask(user, parsed.data.message, parsed.data.page)); } catch (err) { console.error("Chat error:", err); return fail("Something went wrong. Please try again.", 500); }
}

// DELETE /api/chat -> clear my conversation
export async function DELETE() {
  const { user, error } = await authorizeApi(PERMISSIONS.CHAT_USE);
  if (error) return error;
  try { return NextResponse.json(await clearConversation(user)); } catch (err) { console.error("Chat clear error:", err); return fail("Something went wrong. Please try again.", 500); }
}
