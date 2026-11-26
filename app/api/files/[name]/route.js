import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/authz";
import { readUpload } from "@/services/fileStorage";

const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

// GET /api/files/<uuid>.jpg   Uploaded photos are served only to signed-in users.
// The name is a random uuid (cannot be guessed) and is checked against a strict pattern (no "../").
export async function GET(_request, { params }) {
  const session = await getSessionUser();
  if (session.state !== "ok") return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { name } = await params;
  const file = await readUpload(name);
  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });

  return new NextResponse(file, {
    headers: {
      "Content-Type": TYPES[name.split(".").pop()],
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
