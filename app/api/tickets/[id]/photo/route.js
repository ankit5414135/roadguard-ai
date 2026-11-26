import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, MIN_UPLOAD_BYTES } from "@/lib/detection";
import { detectImageType } from "@/lib/fileSignature";
import { PERMISSIONS } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rateLimit";
import { saveAfterPhoto } from "@/services/ticketService";

const fail = (message, status) => NextResponse.json({ error: message }, { status });

// POST /api/tickets/TKT-3001/photo   multipart field "image": the photo of the finished repair (assigned worker only)
export async function POST(request, { params }) {
  const { user, error } = await authorizeApi(PERMISSIONS.TICKETS_WORK);
  if (error) return error;
  const { id } = await params;
  if (!/^TKT-\d{4,}$/.test(id)) return fail("Ticket not found.", 404);

  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_UPLOAD_BYTES + 200 * 1024) return fail("The photo is larger than 4 MB.", 413);

  let form;
  try {
    form = await request.formData();
  } catch {
    return fail("Send the photo as a form.", 400);
  }
  const file = form.get("image");
  if (!file || typeof file === "string" || file.size === 0) return fail("Choose a photo.", 400);
  if (file.size > MAX_UPLOAD_BYTES) return fail("The photo is larger than 4 MB.", 413);
  if (file.size < MIN_UPLOAD_BYTES) return fail("The file is too small to be a photo.", 400);
  const buffer = Buffer.from(await file.arrayBuffer());
  const realType = detectImageType(buffer);
  if (!realType || !ALLOWED_IMAGE_TYPES[realType]) return fail("Only real JPG, PNG or WebP photos are accepted.", 415);

  const limit = checkRateLimit(`ticketphoto:${user.id}`, { limit: 30, windowMs: 60 * 60 * 1000 });
  if (!limit.allowed) return NextResponse.json({ error: "Too many photos in a short time. Please wait a while." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });

  try {
    const result = await saveAfterPhoto(user, id, { buffer, mimeType: realType });
    if (result.error) return fail(result.error, result.status);
    return NextResponse.json({ afterPhoto: result.afterPhoto }, { status: 201 });
  } catch (err) {
    console.error("Ticket photo error:", err);
    return fail("Something went wrong while saving the photo. Please try again.", 500);
  }
}
