// Rules for uploaded photos. Shared by the browser (instant feedback) and the server (the real check).

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel rejects request bodies above 4.4 MB)
export const MIN_UPLOAD_BYTES = 1024; // anything smaller is not a real photo
export const ALLOWED_IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const ACCEPT_ATTRIBUTE = Object.keys(ALLOWED_IMAGE_TYPES).join(",");

// The analyzer (services/potholeDetector.js) reads the photo's pixels. It is NOT a trained neural network,
// so this text is shown wherever results appear.
export const DETECTION_MODEL = "image-analysis-v1";
export const SIMULATION_NOTICE =
  "Automatic image analysis: finds dark, compact hollows on a road surface. It is not a trained AI model, so an officer must confirm every result before it is saved.";

export const SCAN_STATUSES = ["analyzed", "saving", "saved"];

// Returns an error message, or "" when the file is acceptable. Used in the browser.
export function validateUploadMeta({ type, size }) {
  if (!ALLOWED_IMAGE_TYPES[type]) return "Choose a JPG, PNG or WebP image.";
  if (size > MAX_UPLOAD_BYTES) return "The image is larger than 4 MB.";
  if (size < MIN_UPLOAD_BYTES) return "The file is too small to be a photo.";
  return "";
}
