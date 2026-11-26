import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/authz";
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, MIN_UPLOAD_BYTES } from "@/lib/detection";
import { detectImageType } from "@/lib/fileSignature";
import { PERMISSIONS } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rateLimit";
import { complaintListSchema, complaintSchema, getFieldErrors } from "@/lib/validators";
import { createComplaint, listComplaints } from "@/services/complaintService";

const fail = (message, status, extra = {}) => NextResponse.json({ error: message, ...extra }, { status });

// POST /api/complaints   multipart form: category, description, latitude, longitude, roadId?, roadName?, image?
// Order: logged in -> permission -> valid fields -> valid photo -> rate limit -> create
export async function POST(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.COMPLAINTS_CREATE);
  if (error) return error;

  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_UPLOAD_BYTES + 200 * 1024) return fail("The photo is larger than 4 MB.", 413);

  let form;
  try {
    form = await request.formData();
  } catch {
    return fail("Send the complaint as a form.", 400);
  }

  const parsed = complaintSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, value]) => typeof value === "string")));
  if (!parsed.success) return fail("Please fix the highlighted fields.", 400, { fieldErrors: getFieldErrors(parsed.error) });

  // The photo is optional. An empty file input arrives as a file with no size: treat it as "no photo".
  let image = null;
  const file = form.get("image");
  if (file && typeof file !== "string" && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES) return fail("The photo is larger than 4 MB.", 413);
    if (file.size < MIN_UPLOAD_BYTES) return fail("The file is too small to be a photo.", 400);
    const buffer = Buffer.from(await file.arrayBuffer());
    const realType = detectImageType(buffer);
    if (!realType || !ALLOWED_IMAGE_TYPES[realType]) return fail("Only real JPG, PNG or WebP photos are accepted.", 415);
    image = { buffer, mimeType: realType };
  }

  // Only complaints that are valid and about to be saved use up the allowance, so a typo never locks a citizen out.
  const limit = checkRateLimit(`complaint:${user.id}`, { limit: 10, windowMs: 60 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json({ error: "You have sent several complaints in a short time. Please wait a while before sending another." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  try {
    const result = await createComplaint(user, parsed.data, image);
    if (result.error) return fail(result.error, result.status, { fieldErrors: result.fieldErrors });
    return NextResponse.json({ complaint: result.complaint }, { status: 201 });
  } catch (err) {
    console.error("Create complaint error:", err);
    return fail("Something went wrong while sending your complaint. Please try again.", 500);
  }
}

// GET /api/complaints?status=&category=&q=&page=   citizens get their own, staff get everyone's
export async function GET(request) {
  const { user, error } = await authorizeApi(PERMISSIONS.COMPLAINTS_VIEW);
  if (error) return error;

  const parsed = complaintListSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return fail("Invalid filter.", 400, { fieldErrors: getFieldErrors(parsed.error) });

  try {
    return NextResponse.json(await listComplaints(user, parsed.data));
  } catch (err) {
    console.error("List complaints error:", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}
