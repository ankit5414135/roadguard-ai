# One-click setup and start

**Windows (recommended path)**
1. Unzip the project (right-click the zip, Extract All). Do not run it from inside the zip.
2. Double-click **`1-SETUP-Windows.bat`** and click Yes when Windows asks for permission. It installs Node.js and MongoDB if they are missing, creates `.env.local`, installs the packages and loads the demo data. Needs internet; takes about 5-10 minutes the first time.
3. Double-click **`2-START-Windows.bat`**. It starts the app and opens http://localhost:3000. Use this one every time from now on.
4. Sign in with `admin@roadguard.ai` / `Demo@12345`. Keep the black window open while you use the app; close it to stop.

**Mac / Linux:** install Node.js 20.6+ and MongoDB, then run `START-HERE-Mac.command` (first time: right-click, Open) or `./START-HERE-Linux.sh`.

If MongoDB cannot be installed automatically, the setup asks you to paste a free MongoDB Atlas connection string instead (steps are shown on screen).

The manual steps below do the same thing by hand.

---

# RoadGuard AI — Setup Guide (run it on your computer)

Time needed: about 15 minutes. **You need only two things installed: Node.js and MongoDB.**
**You do NOT need MySQL.** This project uses MongoDB only (no SQL database, no Prisma, no Sequelize).

---

## Step 0. What to install

| Tool | Version | Why | Check it is installed |
| --- | --- | --- | --- |
| Node.js | **20.6 or newer** (22 LTS recommended) | runs the app | `node -v` |
| npm | comes with Node | installs packages | `npm -v` |
| MongoDB | local Community Server **or** a free Atlas cloud database | stores all data | see Step 2 |
| A code editor (optional) | VS Code | editing `.env.local` | |
| MongoDB Compass (optional) | any | look at the data | |

Install Node.js from <https://nodejs.org> (choose the **LTS** button, accept the defaults), then **close and reopen your terminal**.

---

## Step 1. Open the project

Unzip `roadguard-ai-stage18.zip`. Open a terminal **inside the `roadguard-ai` folder** (the folder that contains `package.json`).

- Windows: open the folder in File Explorer, click the address bar, type `cmd`, press Enter.
- macOS: right-click the folder → *New Terminal at Folder*.
- VS Code: *File → Open Folder*, then *Terminal → New Terminal*.

Check you are in the right place:

```bash
node -v        # v20.6 or higher
dir            # Windows   (macOS/Linux: ls)   → you should see package.json
```

---

## Step 2. Set up MongoDB (choose ONE option)

### Option A — MongoDB Atlas (free cloud, easiest, nothing to install)

1. Create an account at <https://www.mongodb.com/cloud/atlas/register>.
2. Create a free **M0** cluster (any region near you).
3. **Database Access** → *Add New Database User* → username and a password (use letters and numbers only, so you do not have to URL-encode it). Role: *Read and write to any database*.
4. **Network Access** → *Add IP Address* → *Add Current IP Address* (or `0.0.0.0/0` for any address; fine for learning).
5. **Database** → *Connect* → *Drivers* → copy the string. Add the database name `roadguard` before the `?`:

```
mongodb+srv://myuser:mypassword@cluster0.abcde.mongodb.net/roadguard?retryWrites=true&w=majority
```

That string is your `MONGODB_URI`.

### Option B — MongoDB installed on your computer

**Windows**
1. Download *MongoDB Community Server* (MSI) from <https://www.mongodb.com/try/download/community>.
2. Run the installer → *Complete* → keep **"Install MongoDB as a Service"** ticked → tick **MongoDB Compass**.
3. It now starts automatically with Windows. Check: open *Services* and look for "MongoDB Server" = Running.

**macOS (Homebrew)**
```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

**Ubuntu / Debian**
Follow the official steps for your version: <https://www.mongodb.com/docs/manual/administration/install-on-linux/> and then
```bash
sudo systemctl start mongod
sudo systemctl enable mongod
sudo systemctl status mongod      # should say "active (running)"
```

Your `MONGODB_URI` is then:
```
mongodb://127.0.0.1:27017/roadguard
```
(`127.0.0.1` is used instead of `localhost` on purpose: on some computers `localhost` resolves to IPv6 and MongoDB refuses the connection.)

You do not need to create the database or any collections by hand. The seed step does it.

---

## Step 3. Install the project's packages

```bash
npm install
```
This takes 1–3 minutes and creates `node_modules`. Warnings about "deprecated" or "audit" are normal; do **not** run `npm audit fix --force` (it would upgrade major versions and break the app).

---

## Step 4. Create your `.env.local` file

Copy the example file:

```bash
# macOS / Linux
cp .env.example .env.local
# Windows (cmd)
copy .env.example .env.local
```

Create a secret (works on every operating system):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Open `.env.local` in an editor and set the two required lines:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/roadguard
AUTH_SECRET=paste-the-long-random-text-here
```

Rules: no spaces around `=`; no quotes needed; the file must be named exactly `.env.local` (not `.env.local.txt`; on Windows turn on *View → File name extensions* to check).
If you chose Atlas, paste your Atlas string as `MONGODB_URI`.

Check your settings:

```bash
npm run check-env
```
You want to see `OK: environment looks ready.`

---

## Step 5. Load the demo data

```bash
npm run seed
```
You should see counts (potholes, complaints, tickets ...) and the list of demo accounts. Check any time with `npm run db:status`.

---

## Step 6. Start the app

```bash
npm run dev
```
Open <http://localhost:3000>. (If port 3000 is busy: `npm run dev -- -p 3001`.)

Sign in with the one-click demo buttons on the login page, or with an email below. **Password for every demo account: `Demo@12345`**

| Email | Role | What you will see |
| --- | --- | --- |
| superadmin@roadguard.ai | Super Admin | everything, including the System card in Settings |
| admin@roadguard.ai | Municipal Admin | all operations, teams, users, analytics |
| officer@roadguard.ai | Inspection Officer | detection, inspections, tickets, complaints |
| worker@roadguard.ai | Field Worker | only their assigned repair jobs |
| citizen@roadguard.ai | Citizen | report a road problem and track it |

### Things worth trying (a 5-minute tour)
1. As **citizen**: *Complaints → New*, report a pothole with a photo.
2. As **admin**: open that complaint, create a ticket, assign a team and worker.
3. As **worker**: open the job, add a repair photo and cost, mark it done.
4. As **officer**: *AI Detection*, upload a road photo, save the detected potholes to the map.
5. As **admin**: *Analytics* and *Reports* (download CSV, or Print → Save as PDF).
6. Click the round chat button (bottom right) and ask "Which tickets are overdue?" or "Give me an overview".

---

## Step 7. Run the production build (optional)

```bash
npm run build
npm start
```
Open <http://localhost:3000>. The first `npm run build` needs internet access (it downloads the Inter and JetBrains Mono fonts from Google Fonts). The map also needs internet for its map tiles.

---

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `MONGODB_URI is not set` | `.env.local` is missing, misnamed, or not in the project root. Redo Step 4. |
| `MongooseServerSelectionError` / `ECONNREFUSED 127.0.0.1:27017` | MongoDB is not running. Start the service (Step 2), or use Atlas. |
| Atlas: `bad auth` | Wrong password in the URI, or special characters not URL-encoded. Use a simple password. |
| Atlas: connection times out | Your IP is not in *Network Access*. Add it. |
| `Cannot find module` / red build error | Run `npm install` again in the folder containing `package.json`. |
| `node: bad option: --env-file` | Node is older than 20.6. Install the LTS version. |
| Login says "Invalid email or password" for a demo user | You skipped `npm run seed`, or seeded a different database than `MONGODB_URI` points to. |
| "MissingSecret" / sessions not working | `AUTH_SECRET` is empty in `.env.local`. Restart `npm run dev` after editing the file. |
| Changed `.env.local` but nothing happens | Stop the server (Ctrl+C) and run `npm run dev` again. |
| Map is grey with no tiles | No internet (tiles come from OpenStreetMap). Markers still work. |
| Port 3000 already in use | `npm run dev -- -p 3001` |
| Want to reset the demo data | `npm run seed` again (it only replaces records marked as demo). |

## What each folder is (for your viva or interview)

- `app/` pages and API routes (Next.js App Router) · `components/` UI pieces · `services/` business rules and database access
- `models/` Mongoose schemas · `lib/` shared helpers: permissions, validators, formatting
- `middleware.js` protect-by-default sign-in check · `scripts/` seed, db status, environment check
