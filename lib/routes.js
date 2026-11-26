// Pages anyone can open without logging in. EVERYTHING ELSE requires login.
// (Protect-by-default is safer: a new page is private unless we deliberately list it here.)
export const publicPaths = ["/", "/login", "/register", "/forgot-password", "/reset-password"];

// Pages only for logged-out visitors. A logged-in user is sent to the dashboard instead.
export const authPages = ["/login", "/register", "/forgot-password"];

function isSafePath(path) {
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("\\");
}

// After login we send the user back to the page they wanted. The address comes from the URL,
// so an attacker could craft /login?callbackUrl=https://evil.com ("open redirect").
// We only accept paths inside OUR site. The middleware gives us a full URL like
// http://localhost:3000/settings, so a full URL is accepted only if its host is ours.
export function getSafeCallbackUrl(value, currentHost, fallback = "/dashboard") {
  if (typeof value !== "string" || value === "") return fallback;

  if (isSafePath(value)) return value;

  try {
    const url = new URL(value);
    const path = url.pathname + url.search;
    if (currentHost && url.host === currentHost && isSafePath(path)) return path;
  } catch {
    // not a valid URL: fall through to the fallback
  }

  return fallback;
}
