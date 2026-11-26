import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET /api/health   Public on purpose, for uptime monitors and the host's health check.
// It says only "up" or "down" for the app and the database. No data, no versions, no settings.
export async function GET() {
  let database = "down";
  try {
    await connectDB();
    await mongoose.connection.db.admin().ping();
    database = "up";
  } catch {
    database = "down";
  }
  const healthy = database === "up";
  return NextResponse.json(
    { status: healthy ? "ok" : "degraded", database },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
