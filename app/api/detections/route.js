import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, MIN_UPLOAD_BYTES } from "@/lib/detection";
import { detectImageType } from "@/lib/fileSignature";
import { PERMISSIONS } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rateLimit";
import { createScan, listScans } from "@/services/detectionService";

const fail = (message, status) => NextResponse.json({ error: message }, { status });

// POST /api/detections   multipart form with one field: "image"
// Order: logged in -> permission -> rate limit -> valid file -> analyze and store
export async function POST(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.DETECTION_RUN);
  if (error) return error;

  const limit = checkRateLimit(`detect:${user.id}`, { limit: 30, windowMs: 60 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json({ error: "You have uploaded a lot of photos. Please wait a while and try again." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  // Refuse huge bodies before reading them into memory
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_UPLOAD_BYTES + 100 * 1024) return fail("The image is larger than 4 MB.", 413);

  let form;
  try {
    form = await request.formData();
  } catch {
    return fail("Upload the photo as a form field named \"image\".", 400);
  }

  const file = form.get("image");
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") return fail("Choose a photo to upload.", 400);
  if (file.size > MAX_UPLOAD_BYTES) return fail("The image is larger than 4 MB.", 413);
  if (file.size < MIN_UPLOAD_BYTES) return fail("The file is too small to be a photo.", 400);

  const buffer = Buffer.from(await file.arrayBuffer());
  // Trust the file's own first bytes, not its name or the type the browser claims
  const realType = detectImageType(buffer);
  if (!realType || !ALLOWED_IMAGE_TYPES[realType]) return fail("Only real JPG, PNG or WebP images are accepted.", 415);

  try {
    const scan = await createScan(user, { buffer, mimeType: realType, originalName: file.name });
    return NextResponse.json({ scan }, { status: 201 });
  } catch (err) {
    console.error("Create scan error:", err);
    return fail("Something went wrong while analyzing the photo. Please try again.", 500);
  }
}

// GET /api/detections  -> recent scans (admins: everyone's, officers: their own)
export async function GET() {
  const { user, error } = await authorizeApi(PERMISSIONS.DETECTION_RUN);
  if (error) return error;
  try {
    return NextResponse.json({ scans: await listScans(user) });
  } catch (err) {
    console.error("List scans error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}
