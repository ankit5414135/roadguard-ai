import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { connectDB } from "../lib/db.js";
import Upload from "../models/Upload.js";

// Uploaded photos are NOT stored inside normal records: the records keep only the address ("/api/files/<name>").
// Two storage drivers, chosen by STORAGE_DRIVER:
//   "disk"      local folder (default in development; temporary on serverless hosting)
//   "database"  an `uploads` collection in MongoDB (default in production, works on Vercel)
// For a very large public site you would move to S3 / Cloudinary: only this file would change.

export function storageDriver() {
  const chosen = process.env.STORAGE_DRIVER;
  if (chosen === "disk" || chosen === "database") return chosen;
  return process.env.NODE_ENV === "production" ? "database" : "disk";
}

const UPLOAD_DIR = () => process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads");
const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

// uuid + extension. Because we generate the name, a user can never choose a path like "../../secret".
export const FILE_NAME_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export async function saveUpload(buffer, extension) {
  const name = `${randomUUID()}.${extension}`;
  if (storageDriver() === "database") {
    await connectDB();
    await Upload.create({ name, contentType: TYPES[extension], data: buffer });
  } else {
    await mkdir(UPLOAD_DIR(), { recursive: true });
    await writeFile(path.join(UPLOAD_DIR(), name), buffer, { flag: "wx" });
  }
  return { name, url: `/api/files/${name}` };
}

export async function readUpload(name) {
  if (!FILE_NAME_PATTERN.test(name)) return null;
  try {
    if (storageDriver() === "database") {
      await connectDB();
      const doc = await Upload.findOne({ name }).lean();
      return doc ? Buffer.from(doc.data.buffer ?? doc.data) : null;
    }
    return await readFile(path.join(UPLOAD_DIR(), name));
  } catch {
    return null;
  }
}
