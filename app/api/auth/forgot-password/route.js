import crypto from "crypto";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { forgotPasswordSchema, getFieldErrors } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

const GENERIC_MESSAGE = "If an account exists for that email, a password reset link has been created.";

// Email sending is NOT built yet, so a real reset link can only be shown on screen in
// development (or when you deliberately set DEV_RESET_LINKS=true for a demo deployment).
// We never pretend an email was sent.
function canShowResetLinkOnScreen() {
  return process.env.NODE_ENV !== "production" || process.env.DEV_RESET_LINKS === "true";
}

export async function POST(request) {
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(`forgot-ip:${ip}`, { limit: 10, windowMs: 15 * 60 * 1000 });
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email address.", fieldErrors: getFieldErrors(parsed.error) },
      { status: 400 }
    );
  }
  const { email } = parsed.data;

  // Be honest: without email delivery AND without the on-screen option, we cannot deliver a link.
  if (!canShowResetLinkOnScreen()) {
    return NextResponse.json(
      { error: "Password reset by email is not configured on this server. Please contact an administrator." },
      { status: 503 }
    );
  }

  const emailLimit = checkRateLimit(`forgot-email:${email}`, { limit: 3, windowMs: 15 * 60 * 1000 });
  if (!emailLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests for this email. Please try again later." },
      { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
    );
  }

  try {
    await connectDB();
    const user = await User.findOne({ email, status: "active" });

    if (!user) {
      // Same answer as success, so attackers cannot discover which emails are registered.
      return NextResponse.json({ message: GENERIC_MESSAGE });
    }

    // The raw token goes in the link. Only its SHA-256 hash is stored in the database.
    const token = crypto.randomBytes(32).toString("hex");
    user.resetTokenHash = crypto.createHash("sha256").update(token).digest("hex");
    user.resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000); // valid for 1 hour
    await user.save();

    const origin = new URL(request.url).origin;
    const devResetLink = `${origin}/reset-password?token=${token}&email=${encodeURIComponent(email)}`;

    return NextResponse.json({ message: GENERIC_MESSAGE, devResetLink });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
