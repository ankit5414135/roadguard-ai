import { signOut } from "@/auth";

// Pages send people here when their login cookie is still valid but the account was disabled or deleted,
// or when the password changed / "sign out everywhere" was used after this sign-in.
// A page cannot delete a cookie, but a route handler can.
//   ?reason=sessions -> "please sign in again" notice     ?reason=changed -> "password updated" notice
export async function GET(request) {
  const reason = new URL(request.url).searchParams.get("reason");
  const to = reason === "sessions" ? "/login?ended=sessions" : reason === "changed" ? "/login?reset=1" : "/login?ended=1";
  await signOut({ redirectTo: to });
}
