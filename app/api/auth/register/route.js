import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { ROLES } from "@/lib/roles";
import { getFieldErrors, registerSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(request) {
  // 1) Rate limit: 5 sign-ups per hour from one IP address
  const limit = checkRateLimit(`register:${getClientIp(request)}`, { limit: 5, windowMs: 60 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many sign-up attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  // 2) Read the JSON body
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // 3) Validate on the server (browser validation can be skipped by anyone)
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please fix the highlighted fields.", fieldErrors: getFieldErrors(parsed.error) },
      { status: 400 }
    );
  }

  const { name, email, phone, password } = parsed.data;

  try {
    await connectDB();

    if (await User.exists({ email })) {
      return NextResponse.json(
        { error: "An account with this email already exists.", fieldErrors: { email: "Email already registered" } },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // SECURITY: the role is ALWAYS citizen here. We ignore any "role" sent by the client,
    // so nobody can register themselves as an admin. Staff accounts are created by admins (Stage 11).
    await User.create({ name, email, phone, passwordHash, role: ROLES.CITIZEN });

    return NextResponse.json({ message: "Account created successfully." }, { status: 201 });
  } catch (error) {
    if (error?.code === 11000) {
      // Two people registered the same email at the same moment
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    console.error("Register error:", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
