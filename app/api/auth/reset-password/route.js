import crypto from "crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { getFieldErrors, resetPasswordSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(request) {
  const limit = checkRateLimit(`reset:${getClientIp(request)}`, { limit: 10, windowMs: 15 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) },
      { status: 400 }
    );
  }

  const { email, token, password } = parsed.data;

  try {
    await connectDB();

    // Find the user whose stored token HASH matches and has not expired.
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      email,
      resetTokenHash: tokenHash,
      resetTokenExpires: { $gt: new Date() },
    });

    if (!user) {
      return NextResponse.json({ error: "This reset link is invalid or has expired." }, { status: 400 });
    }

    user.passwordHash = await bcrypt.hash(password, 12);
    user.sessionsValidAfter = new Date(); // anyone signed in with the old password is signed out
    user.resetTokenHash = undefined; // single use: the link stops working immediately
    user.resetTokenExpires = undefined;
    await user.save();

    return NextResponse.json({ message: "Password updated. You can now sign in." });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
