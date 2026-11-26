import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rateLimit";
import { getFieldErrors, searchSchema } from "@/lib/validators";
import { search } from "@/services/searchService";

// GET /api/search?q=jalandhar&limit=6   (everyone signed in; each kind of result follows that role's permissions)
export async function GET(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.SEARCH_USE);
  if (error) return error;
  const q = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = searchSchema.safeParse(q);
  if (!parsed.success) return NextResponse.json({ error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) }, { status: 400 });
  // after validation, so typing mistakes do not use up the allowance
  const limit = checkRateLimit(`search:${user.id}`, { limit: 90, windowMs: 60_000 });
  if (!limit.allowed) return NextResponse.json({ error: "You are searching too quickly. Wait a moment and try again." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  try {
    return NextResponse.json(await search(user, parsed.data.q, parsed.data.limit), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Search error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
