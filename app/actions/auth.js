"use server";

import { signOut } from "@/auth";

// A "server action": a function that runs on the server but can be called from a <form>.
// Signing out must clear the session cookie, which only the server can do.
export async function logoutAction() {
  await signOut({ redirectTo: "/login?signedOut=1" });
}
