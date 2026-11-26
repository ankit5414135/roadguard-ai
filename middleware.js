import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

// Runs BEFORE a page or API is served. The `authorized` callback in auth.config.js
// decides who may continue. This is our first line of defence (the pages and APIs check again).
export default NextAuth(authConfig).auth;

export const config = {
  // Run on everything except Next.js internals and static files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico)$).*)"],
};
