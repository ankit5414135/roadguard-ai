// One-click setup and start. Run by START-HERE-Windows.bat / START-HERE-Mac.command / START-HERE-Linux.sh
// (or directly:  node scripts/setup-start.mjs).  Safe to run again and again.
//
// What it does, in order:
//   1. checks Node.js           2. creates .env.local (with a fresh AUTH_SECRET)
//   3. installs packages        4. makes sure MongoDB is reachable (starts a local one if it can,
//                                  otherwise asks you for a free MongoDB Atlas connection string)
//   5. loads demo data once     6. starts the app and opens your browser
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import { dirname, join } from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const isWin = process.platform === "win32";
const npm = isWin ? "npm.cmd" : "npm";
const say = (m = "") => console.log(m);
const step = (n, m) => say(`\n[${n}/6] ${m}`);
const fail = (m) => { console.error(`\nSTOPPED: ${m}\n`); process.exit(1); };
const ask = async (q) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); try { return (await rl.question(q)).trim(); } finally { rl.close(); } };
// On Windows .cmd files must run through a shell.
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { stdio: "inherit", shell: isWin, ...opts });

say("=======================================================");
say("  RoadGuard AI - setup and start");
say("=======================================================");

// 1. Node
step(1, "Checking Node.js");
const [maj, min] = process.versions.node.split(".").map(Number);
if (maj < 20 || (maj === 20 && min < 6)) fail(`Node.js ${process.versions.node} is too old. Install Node.js 20.6 or newer (the LTS version) from https://nodejs.org and run this again.`);
say(`Node.js ${process.versions.node} - OK`);

// 2. .env.local
step(2, "Preparing .env.local");
const envPath = ".env.local";
const readEnv = () => (existsSync(envPath) ? readFileSync(envPath, "utf8") : "");
const getVar = (text, key) => (text.match(new RegExp(`^\\s*${key}\\s*=\\s*(.*?)\\s*$`, "m")) || [])[1]?.replace(/^["']|["']$/g, "") || "";
const setVar = (key, value) => {
  let text = readEnv();
  if (!text) text = readFileSync(".env.example", "utf8");
  const re = new RegExp(`^\\s*${key}\\s*=.*$`, "m");
  text = re.test(text) ? text.replace(re, `${key}=${value}`) : `${text.trimEnd()}\n${key}=${value}\n`;
  writeFileSync(envPath, text);
};
if (!existsSync(envPath)) { writeFileSync(envPath, readFileSync(".env.example", "utf8")); say("Created .env.local from .env.example"); }
if (getVar(readEnv(), "AUTH_SECRET").length < 32) { setVar("AUTH_SECRET", randomBytes(32).toString("base64")); say("Generated a random AUTH_SECRET"); }
if (getVar(readEnv(), "AUTH_SECRET").length < 32) fail("Could not write AUTH_SECRET to .env.local. Check that the folder is writable and the file is named exactly .env.local (not .env.local.txt).");
if (!getVar(readEnv(), "MONGODB_URI")) setVar("MONGODB_URI", "mongodb://127.0.0.1:27017/roadguard");
say(`Database address: ${getVar(readEnv(), "MONGODB_URI").replace(/\/\/[^@/]*@/, "//***@")}`);

// 3. packages
step(3, "Installing packages (first time only; takes 1-3 minutes)");
if (!existsSync("node_modules/next")) {
  const r = run(npm, ["install", "--no-audit", "--no-fund"]);
  if (r.status !== 0) fail("npm install failed. Check your internet connection and run this again.");
} else say("Already installed - skipping");

// 4. MongoDB
step(4, "Checking MongoDB");
const { default: mongoose } = await import("mongoose");
async function canConnect(uri) {
  try { const c = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 4000 }).asPromise(); await c.close(); return true; } catch { return false; }
}
const portFree = (port) => new Promise((res) => { const s = net.createServer().once("error", () => res(false)).once("listening", () => s.close(() => res(true))).listen(port, "127.0.0.1"); });
let mongod = null;
let uri = getVar(readEnv(), "MONGODB_URI");
if (!(await canConnect(uri))) {
  const local = /127\.0\.0\.1|localhost/.test(uri);
  if (local) {
    say("MongoDB is not running. Looking for a local MongoDB to start...");
    const found = spawnSync(isWin ? "where" : "which", ["mongod"], { shell: isWin, encoding: "utf8" });
    if (found.status === 0) {
      mkdirSync(join(root, ".mongo-data"), { recursive: true });
      mongod = spawn("mongod", ["--dbpath", join(root, ".mongo-data"), "--bind_ip", "127.0.0.1", "--port", "27017"], { stdio: "ignore", shell: isWin });
      for (let i = 0; i < 15 && !(await canConnect(uri)); i++) await new Promise((r) => setTimeout(r, 1000));
      if (await canConnect(uri)) say("Started a local MongoDB (data kept in the .mongo-data folder).");
    }
  }
  if (!(await canConnect(uri))) {
    say("\nNo MongoDB could be reached. Easiest fix (free, 3 minutes, nothing to install):");
    say("  1. Go to https://www.mongodb.com/cloud/atlas and create a free M0 cluster");
    say("  2. Database Access: add a user (use a simple letters-and-numbers password)");
    say("  3. Network Access: add 0.0.0.0/0 (allow from anywhere) while learning");
    say("  4. Connect > Drivers: copy the connection string");
    say("Or install MongoDB Community Server (mongodb.com/try/download/community), start it, and run this again.\n");
    for (let attempt = 0; attempt < 3; attempt++) {
      const answer = await ask("Paste your Atlas connection string here (or press Enter to quit): ");
      if (!answer) fail("No database. Set up MongoDB (see SETUP.md) and run this again.");
      if (!/^mongodb(\+srv)?:\/\//.test(answer)) { say("That does not start with mongodb:// or mongodb+srv:// - try again."); continue; }
      // Atlas strings have no database name; add /roadguard before the "?".
      let candidate = answer;
      if (!/^mongodb(\+srv)?:\/\/[^/]+\/[^?]+/.test(candidate)) candidate = candidate.includes("/?") ? candidate.replace("/?", "/roadguard?") : candidate.replace(/\/?$/, "/roadguard");
      say("Testing the connection...");
      if (await canConnect(candidate)) { uri = candidate; setVar("MONGODB_URI", uri); say("Connected. Saved to .env.local."); break; }
      say("Could not connect. Check the password, and that your IP address is allowed in Network Access.");
    }
    if (!(await canConnect(uri))) fail("Still no database connection. See SETUP.md, section on MongoDB.");
  }
} else say("MongoDB connection - OK");

// 5. demo data
step(5, "Loading demo data (only if the database is empty)");
const status = spawnSync(npm, ["run", "db:status", "--silent"], { encoding: "utf8", shell: isWin });
if (/are DEMO data/.test(status.stdout || "")) say("Demo data already present - skipping");
else { const r = run(npm, ["run", "seed", "--silent"]); if (r.status !== 0) fail("Loading demo data failed. See the message above."); }

// 6. start
if (process.argv.includes("--setup-only")) {
  say("\n=======================================================");
  say("  Setup finished. Everything is ready.");
  say("  To run the project, double-click  2-START-Windows.bat");
  say("  Sign in with admin@roadguard.ai / Demo@12345");
  say("=======================================================");
  process.exit(0);
}
step(6, "Starting RoadGuard AI");
let port = 3000;
while (!(await portFree(port)) && port < 3010) port++;
const url = `http://localhost:${port}`;
say(`\nOpen ${url} in your browser (it opens by itself in a few seconds).`);
say("Sign in with  admin@roadguard.ai  /  Demo@12345   (others: officer@, worker@, citizen@, superadmin@)");
say("Keep this window open while you use the app. Press Ctrl+C here to stop it.\n");
const app = spawn(npm, ["run", "dev", "--", "-p", String(port)], { stdio: "inherit", shell: isWin });
const opener = isWin ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
const waitThenOpen = async () => {
  for (let i = 0; i < 90; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    if (!(await portFree(port))) { try { spawn(opener[0], opener[1], { stdio: "ignore", detached: true }).unref(); } catch {} return; }
  }
};
waitThenOpen();
const stop = () => { try { app.kill(); } catch {} try { mongod?.kill(); } catch {} process.exit(0); };
process.on("SIGINT", stop); process.on("SIGTERM", stop);
app.on("exit", (code) => { try { mongod?.kill(); } catch {} process.exit(code ?? 0); });
