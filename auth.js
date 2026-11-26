import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { loginSchema } from "@/lib/validators";
import { checkRateLimit, resetRateLimit } from "@/lib/rateLimit";

// Custom errors. The `code` reaches the login form so it can show a helpful message.
class RateLimitedError extends CredentialsSignin {
  code = "rate_limited";
}
class AccountDisabledError extends CredentialsSignin {
  code = "account_disabled";
}

// Used when the email does not exist, so a wrong email takes as long as a wrong password.
let dummyHash = null;
function getDummyHash() {
  if (!dummyHash) dummyHash = bcrypt.hashSync("not-a-real-password", 12);
  return dummyHash;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {}, remember: {} },

      // Runs when someone submits the login form. Return a user object to log in, or null to refuse.
      async authorize(credentials) {
        const parsed = loginSchema.safeParse({
          email: credentials?.email,
          password: credentials?.password,
          remember: credentials?.remember === "true",
        });
        if (!parsed.success) return null;

        const { email, password, remember } = parsed.data;

        // At most 10 attempts per email every 15 minutes.
        const rateKey = `login:${email}`;
        const limit = checkRateLimit(rateKey, { limit: 10, windowMs: 15 * 60 * 1000 });
        if (!limit.allowed) throw new RateLimitedError();

        await connectDB();
        const user = await User.findOne({ email }).select("+passwordHash");

        const passwordMatches = await bcrypt.compare(password, user ? user.passwordHash : getDummyHash());
        if (!user || !passwordMatches) return null; // same generic error for both cases

        if (user.status !== "active") throw new AccountDisabledError();

        resetRateLimit(rateKey);
        user.lastLoginAt = new Date();
        await user.save();

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          remember,
        };
      },
    }),
  ],
});
