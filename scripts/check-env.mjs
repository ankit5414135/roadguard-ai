// Run before deploying:   npm run check-env
// On the host, set the same variables in its dashboard, then run this with NODE_ENV=production.
import { existsSync, readFileSync } from "node:fs";

// Load .env.local (if present) so `npm run check-env` sees the same values as the app.
// Real environment variables win over the file. Simple KEY=VALUE lines only.
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith("#") && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const problems = [];
const warnings = [];
const prod = process.env.NODE_ENV === "production";

const uri = process.env.MONGODB_URI || "";
if (!uri) problems.push("MONGODB_URI is not set.");
else if (!/^mongodb(\+srv)?:\/\//.test(uri)) problems.push("MONGODB_URI must start with mongodb:// or mongodb+srv://");
else if (prod && /127\.0\.0\.1|localhost/.test(uri)) problems.push("MONGODB_URI points at this machine. Use a hosted database such as MongoDB Atlas.");

const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "";
if (!secret) problems.push("AUTH_SECRET is not set (generate one: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\").");
else if (secret.length < 32) problems.push("AUTH_SECRET is shorter than 32 characters.");

if (prod && process.env.STORAGE_DRIVER === "disk") problems.push("STORAGE_DRIVER=disk loses uploaded photos on serverless hosting. Use database.");
if (process.env.DEV_RESET_LINKS === "true") warnings.push("DEV_RESET_LINKS=true shows password-reset links on screen. Anyone who knows an email could take that account over. Demo sites only.");
if (process.env.DEMO_LOGIN === "true") warnings.push("DEMO_LOGIN=true shows one-click demo sign-in buttons. The demo accounts share a public password. Demo sites only.");
if (prod && !process.env.AUTH_URL && !process.env.VERCEL) warnings.push("AUTH_URL is not set. Behind a proxy that is not Vercel, set it to your site address.");

for (const p of problems) console.error("PROBLEM:", p);
for (const w of warnings) console.warn("WARNING:", w);
if (!problems.length) console.log(warnings.length ? "OK, with warnings above." : "OK: environment looks ready.");
process.exit(problems.length ? 1 : 0);
