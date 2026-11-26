// The parts of the auth setup that are safe to run in Next.js middleware.
// Middleware runs on the "edge" where database drivers and bcrypt do not work,
// so the database login code lives in auth.js and this file stays lightweight.

import { authPages, publicPaths } from "@/lib/routes";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Development convenience: if AUTH_SECRET is missing, use a fixed local-only secret so the app still
// runs. It is never used in production (there a missing secret is a real error; see npm run check-env).
const DEV_FALLBACK_SECRET = "roadguard-local-development-secret-not-for-production";

export const authConfig = {
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || (process.env.NODE_ENV === "production" ? undefined : DEV_FALLBACK_SECRET),
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 }, // hard limit: 30 days
  trustHost: true,
  providers: [], // the real provider is added in auth.js
  callbacks: {
    // Runs for every request that matches middleware.js. Return true to allow, false to send to /login.
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const isLoggedIn = Boolean(auth?.user);

      if (pathname.startsWith("/api/auth")) return true; // login/register/reset endpoints
      if (pathname === "/api/health") return true; // uptime check: returns only up/down, no data

      if (isLoggedIn && authPages.includes(pathname)) {
        return Response.redirect(new URL("/dashboard", request.nextUrl));
      }

      if (publicPaths.includes(pathname)) return true;

      if (!isLoggedIn && pathname.startsWith("/api/")) {
        return Response.json({ error: "Authentication required" }, { status: 401 });
      }

      return isLoggedIn; // false => redirected to /login?callbackUrl=...
    },

    // Runs when a token is created or read. `user` is only present at the moment of login.
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.remember = user.remember;
        token.loginAt = Date.now();
      }

      // "Remember me" unchecked => the login only lasts 24 hours. Returning null ends the session.
      if (!token.remember && token.loginAt && Date.now() - token.loginAt > ONE_DAY_MS) {
        return null;
      }

      return token;
    },

    // Decides what the app sees in `session.user`.
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.loginAt = token.loginAt;
      }
      return session;
    },
  },
};
