# RoadGuard AI

AI-Powered Municipal Road Intelligence Platform

Built with Next.js (App Router), JavaScript/JSX, Tailwind CSS, Lucide icons, Framer Motion,
MongoDB + Mongoose and Auth.js (NextAuth v5).

> Project rule: if it appears in the UI, it works. No dead links, no placeholder pages.

## Current status: Stage 18 of 18 (Deployment) — project complete

Working now:

- Login, register, logout, forgot password and reset password
- Sessions (signed JWT cookie), "Remember me" (24 hours without it, 30 days with it)
- Route protection in middleware, in the layout, and for API routes (logged-out API calls get 401)
- Passwords stored as bcrypt hashes; reset tokens stored as SHA-256 hashes, single use, 1 hour expiry
- Public sign-up can only create Citizen accounts (the role is set on the server)
- Rate limiting on login, register, forgot and reset
- Demo accounts for every role (development / demo deployments only)
- Light / Dark / System theme, toasts, responsive app shell, landing page

Stage 3 added:

- One permission table (`lib/permissions.js`) that every page, API route and menu item asks
- Server-side guards (`lib/authz.js`): `requirePermission()` for pages, `authorizeApi()` for API routes
- Real HTTP 401 / 403 responses and a proper "403 Access Denied" page
- Role-based sidebar: each role only sees the pages it may open (hidden links are a convenience, the server still checks)
- The user's role and status are re-read from the database on every request, so disabling an account
  or changing a role takes effect immediately, not when the old login cookie expires
- Role hierarchy: you can only manage accounts ranked below you (a Municipal Admin can never touch a Super Admin)
- Users page (`/users`, read-only list) and `/api/users` routes as the first real protected resource
- "Your access" panel in Settings showing what your role can and cannot do

Stage 4 added:

- 11 Mongoose models plus a counter: User, Ward, Road, Team, Vehicle, Inspection, Pothole, Complaint,
  MaintenanceTicket, Notification, ChatConversation (see "Database" below)
- Human-friendly ids (PTH-1001, CMP-1001, TKT-3001, INS-2001) handed out atomically by `lib/ids.js`
- One file of allowed values and labels (`lib/constants.js`): severities, statuses, categories
- `npm run seed`: demo data for every collection, all marked `isDemo: true`, safe to run again and again
- `npm run db:status`: record count per collection
- "Database overview" card on the dashboard (Municipal Admin and Super Admin) with live counts from MongoDB

Stage 5 added:

- A different dashboard for each role, with every number calculated from MongoDB (`services/dashboardService.js`):
  - **Municipal Admin / Super Admin:** potholes needing repair, critical, awaiting assignment, repaired, open and overdue tickets,
    complaints to review, average road health, average repair time, repair spending, a 6-month detection chart,
    breakdowns by severity / ticket status / ward / complaint status, the worst roads and the latest open potholes
  - **Inspection Officer:** detections and complaints waiting for review, repairs to verify, their own inspections (with progress) and vehicles
  - **Field Worker:** their own repair jobs (earliest deadline first, overdue highlighted), their team, finished repairs
  - **Citizen:** their own complaints and the latest update on each; no one else's data
- Shared building blocks: `StatCard`, `DistributionBars`, `TrendColumns`, `ListCard`, `StatusBadge` (charts are plain HTML/CSS)
- Notifications panel (read-only for now) for officers, workers and citizens
- Empty states: a new account with no data sees zeros and clear messages, never fake numbers
- Rows on the dashboards are plain text, not links, because the detail pages (potholes, complaints, tickets) are built in later stages

Stage 6 added:

- **AI Detection** page (`/detection`) for Inspection Officers, Municipal Admins and Super Admins (permission `detection.run`)
- Upload a JPG, PNG or WebP road photo (max 5 MB). The server checks the file's real first bytes, so a renamed `.txt` or
  `.exe` is refused, and a real photo is accepted whatever its name or claimed type
- A real **image-analysis detector** (`services/potholeDetector.js`) reads the photo's pixels: it checks the photo shows a road, finds dark compact hollows, filters by size and shape, and returns a box, confidence, severity and estimated size.
  It is classical image analysis, not a trained neural network, so every result screen says an officer must confirm it. Sample photos to try are in `demo-photos/`.
  Replace `analyzeImage()` in `services/detectionService.js` with a real model later; nothing else changes
- Result page: photo with boxes, a list of detections, tick the real ones, choose a road, confirm the coordinates
  (or press "Use my current location") and save them as pothole records (status "Pending Review", source "AI detection")
- Saving is safe against double clicks and two people saving at once (an atomic claim plus a unique index in the database)
- Saving lowers the road's health score (`services/roadService.js`), notifies every active admin about each critical pothole,
  and shows up on the dashboards immediately
- Photos are stored on disk (`storage/uploads`, or `UPLOAD_DIR`), never inside MongoDB, and are served only to signed-in users
  at `/api/files/<uuid>.jpg`
- Officers see only their own scans, admins see all. Uploads are limited to 30 per user per hour

API: `POST /api/detections` (multipart field `image`), `GET /api/detections`, `GET /api/detections/SCN-4001`,
`POST /api/detections/SCN-4001/save` (`{ roadId, latitude, longitude, detections: [0, 2] }`), `GET /api/files/<name>`.

Stage 7 added:

- **Road Map** page (`/map`) for every role, built with Leaflet and OpenStreetMap, with marker clustering
- One marker per pothole, coloured by severity (dashed outline = waiting for review, faded = repaired or rejected)
- Filters that really query the database: severity, status, ward, road, detected-within (7 / 30 / 90 days) and search by pothole ID.
  The filters are kept in the address bar, so a filtered map can be shared as a link. The count summary shows the exact totals per severity
- A list next to the map with the same potholes (also the keyboard and screen-reader way to use the map), a details panel,
  "Open in Google Maps", "Show all" and "My location"
- **Role-based visibility, enforced on the server:** field workers and citizens only get potholes an officer has confirmed.
  Unreviewed and rejected ones are never sent to them, even if they edit the address or call the API directly
- **Review queue:** officers and admins confirm or reject a pending detection from the map (`PATCH /api/potholes/PTH-1031/review`).
  Rejecting a pothole recalculates the road's health score
- Deep links: `/map?pothole=PTH-1031` opens that pothole. Pothole ids on the dashboards and in the AI Detection result now link to it
- If the map background cannot load (no internet), a clear notice appears and the markers keep working

API: `GET /api/map/potholes?severity=critical,high&status=confirmed&ward=8&road=<id>&q=PTH-10&days=30`,
`PATCH /api/potholes/PTH-1031/review` with `{ "decision": "confirm" | "reject" }`.

Map tiles come from the public OpenStreetMap server, which is fine for a demo or a small site. For heavy use, switch to a tile
provider with an account (one line in `components/map/LeafletMap.jsx`) and follow the OpenStreetMap tile usage policy.

Stage 8 added:

- **Complaints** (`/complaints`): citizens report a road problem (category, description, optional photo, location). The page works as
  "My complaints" for citizens and as the full list for staff, with status / category / search filters and pagination
- Report form (`/complaints/new`, citizens only): category, description, optional photo (JPG/PNG/WebP, checked by file signature, max 5 MB),
  optional road, landmark and coordinates, "Use my current location"
- On submit the server matches the nearest road (within 15 km) unless the citizen chose one, runs the image-analysis detector on the photo for potholes,
  and moves the complaint Submitted -> AI Analysis -> Under Review. Every step is written to the complaint timeline
- Detail page (`/complaints/CMP-1001`): progress bar, details, photo, linked pothole record and the full timeline
- **Review by officers and admins:** Verify (choose a severity) or Reject (a note is required). Verifying creates a confirmed pothole on the map
  (source "Citizen complaint"), or links to an existing active pothole within 25 m instead of creating a duplicate. Road health is recalculated,
  the citizen is notified, and admins are notified about a new critical pothole
- Privacy: a citizen only ever sees their own complaints (someone else's returns 404). Citizens do not see reporter details or staff names,
  only role labels in the timeline
- Rate limit: 10 valid complaints per citizen per hour (mistakes in the form do not use it up)

API: `POST /api/complaints` (multipart: category, description, latitude, longitude, roadId?, roadName?, image?), `GET /api/complaints?status=&category=&q=&page=`,
`GET /api/complaints/CMP-1001`, `PATCH /api/complaints/CMP-1001/review` with `{ "action": "verify" | "reject", "severity"?, "note"? }`.

Statuses after Verified (Assigned, In Progress, Resolved, Closed) will be driven by maintenance tickets in Stage 9.

Stage 9 added:

- **Tickets** (`/tickets`): a ticket is a repair job for one confirmed pothole. Staff see every ticket; a field worker sees the tickets assigned
  to them and to a team they belong to ("My repair jobs"). Filters: status, priority, search, "overdue only". Citizens have no access (HTTP 403)
- **Workflow:** Open -> Assigned -> In Progress <-> On Hold -> Resolved -> Closed. Every change is written to the ticket history
- **Open a ticket** (`/tickets/new`, officers and admins): pick a confirmed pothole that has no ticket yet. The "Open a repair ticket" links on the
  map and on the complaint page jump here with the pothole already chosen. The due date follows the priority (critical 2 days, high 4, medium 7, low 14)
- **Assign** (officers and admins): choose a team and one of its active field workers (the team leader by default). The worker is notified. Reassigning is
  possible until work starts
- **The repair** (only the assigned worker): Start work, Pause (a reason is required), Resume, add a photo of the finished repair, and Mark repair finished
  (a note is required, cost in rupees is optional)
- **Check the repair** (officers and admins): Approve and close, or Send back with a reason. Closing frees the pothole
- **Everything stays in step:** the pothole moves Awaiting Assignment -> Assigned -> In Progress -> Repaired, the citizen's complaint moves
  Verified -> Assigned -> In Progress -> Resolved -> Closed (each step in its timeline, with a notification to the citizen), and the road health score is recalculated
- A pothole can never have two open tickets: a database rule (`activeFor` unique index) guarantees it even if two people click at the same moment
- Dashboard ticket ids now open the ticket, and the notifications that point to `/tickets/...` now lead somewhere

API: `POST /api/tickets` (`{ potholeId, priority?, note? }`), `GET /api/tickets?status=&priority=&q=&overdue=1&page=`, `GET /api/tickets/TKT-3001`,
`PATCH /api/tickets/TKT-3001` with `{ action: "assign" | "start" | "hold" | "resume" | "resolve" | "verify" | "reject" | "note", teamId?, workerId?, note?, repairCost? }`,
`POST /api/tickets/TKT-3001/photo` (multipart field `image`, assigned worker only).

Stage 10 added:

- **Inspections** (`/inspections`, officers and admins): a drive of an inspection vehicle along planned roads. The list shows status, vehicle, officer,
  progress bar and how many potholes each drive found, with status and search filters
- **Plan a drive** (`/inspections/new`): choose a vehicle, the roads in driving order and a date. The distance is the sum of the road lengths.
  Officers plan for themselves; admins choose the officer. Vehicles in maintenance or offline cannot be booked
- **Run a drive** (its officer, or any admin): Start (takes the vehicle, which becomes Active), Save progress (distance covered and photos taken: entered by hand,
  numbers can only go up and the distance cannot pass the route length), Complete (frees the vehicle and records its last drive) or Cancel (a reason is required, also frees the vehicle).
  Two drives can never run on the same vehicle
- **Uploads:** when you save an AI Detection photo you can attach it to a running drive. The potholes it creates are linked to the drive, and the drive's
  "potholes found" and "photos" counters go up. Each drive page lists the potholes it found, linked to the map
- **Vehicles** (`/vehicles`): everyone with access sees status, assigned officer, running drive and drive count. Admins add vehicles (ids RV-106, RV-107 ...)
  and change a vehicle's registration, status (available / maintenance / offline) or officer. A vehicle on a running drive cannot change status
- Every drive keeps a history (planned, started, completed or cancelled, who and when). The officer dashboard links to the drives and vehicles

Important: the vehicles are not connected to the system, so the distance and photo counts of a drive are typed in by the officer. Nothing here pretends to be live telemetry.

API: `GET/POST /api/inspections`, `GET /api/inspections/INS-2001`, `PATCH /api/inspections/INS-2001` with `{ action: "start" | "progress" | "complete" | "cancel", coveredKm?, imagesCaptured?, note? }`,
`GET/POST /api/vehicles`, `PATCH /api/vehicles/RV-103`, and `inspectionId` is now accepted by `POST /api/detections/SCN-4001/save`.

Stage 11 added:

- **Add users** (`/users/new`, admins): name, email, phone, role, status and a temporary password (with a Generate button). You can only create roles ranked below yours; Super Admin can create any role
- **User page** (`/users/<id>`): details, the records the account is tied to (teams, tickets, complaints, drives, vehicles) and, for those who may, edit name and phone, change role, disable or enable, set a new password, delete.
  You cannot edit or delete yourself, nor accounts at or above your rank. Super Admin accounts are invisible to admins. A new password also cancels any open reset link
- **Role-change guards:** a field worker in a team or with unfinished tickets, or an officer with open drives or a vehicle, cannot be given another role until that work is dealt with (409 with a clear reason)
- **Delete (Super Admin only)** works only for accounts with no records at all, so history keeps its people. Otherwise disable the account
- **Teams** (`/teams`): admins and officers see every team with leader, members and workload (open, waiting for a check, closed, overdue). A field worker sees only their own team
- **Create and edit teams** (`/teams/new`, `/teams/<id>/edit`, admins): choose a leader and members from active field workers. Names are unique (case-insensitive), a worker can be in one team only,
  a member with unfinished tickets cannot leave the team, and a team with ticket history cannot be deleted. The worker dashboard links to the team page

API: `POST /api/users`, `GET /api/users/<id>`, `GET/POST /api/teams`, `GET/PATCH/DELETE /api/teams/<id>`.

Stage 12 added:

- **Analytics** (`/analytics`, admins and officers): every figure is calculated live from the real potholes, complaints, tickets and roads. Nothing is estimated
- **Period** switch (30 days, 90 days, 6 months, 1 year) as plain links, so the URL (`?days=30`) can be shared. An invalid value falls back to 90 days
- **Key numbers:** potholes found, repairs finished and complaints received in the period, each compared with the period just before; share of complaints resolved;
  potholes needing repair, open and overdue tickets and average road health right now
- **Activity over time:** a line chart (drawn as SVG on the server, no chart library) with a "View as table" option that lists the same numbers
- **Breakdowns:** potholes by severity and by stage, complaints by type and by stage
- **Repair performance:** repairs finished, average days from ticket opened to finished, share finished by the due date, recorded cost (and how many repairs have one), average days per priority
- **Wards** (potholes to repair, critical or high, complaints, open tickets, road health), **road health** (good / fair / poor and the eight worst roads) and **repair teams** (finished, average days, open, overdue)

API: `GET /api/analytics?days=30|90|180|365`.

Stage 13 added:

- **Reports** (`/reports`, admins and officers): choose a report (Potholes, Complaints, Maintenance tickets, Inspection drives) and an optional date range. The form is a plain GET form, so the chosen report is in the URL
- The date used depends on the report: date detected, received, opened, or planned for. Both end dates are included; leaving them empty means everything
- **On screen:** a title, the period, the row count and a preview of the first 25 rows. **Download CSV** gives every row (up to 5,000, newest first; if there are more, the page says so). **Print or save as PDF** opens the browser print dialog, with the menu and form hidden and all rows shown
- The CSV opens correctly in Excel (UTF-8 with a byte-order mark), and cells that start with `=`, `+`, `-` or `@` get a leading apostrophe so a spreadsheet can never run them as a formula
- Reports contain no emails, phone numbers or password data. Complaints show only the reporter's name

API: `GET /api/reports/<potholes|complaints|tickets|inspections>?from=YYYY-MM-DD&to=YYYY-MM-DD&format=json|csv`.

Stage 14 added:

- **RoadGuard assistant:** a round button at the bottom right of every page opens a chat panel (also on phones; hidden when printing). Escape closes it
- **It is rule-based, not a language model, and the panel says so.** It recognises what you ask (keywords and record ids), looks the answer up in the real database and writes it out. It never changes anything
- **Role-aware:** the same permission table as the rest of the app decides what it may answer. A citizen asking for overdue tickets or road health is told it is not available; a worker sees only their own and their team's tickets and their own team; staff get the numbers behind Analytics
- **Record look-ups** by id (`TKT-3001`, `CMP-1001`, `PTH-1001`, `INS-2001`) use the same services as the pages, so a record you may not see gets exactly the same answer as one that does not exist
- **"This ticket":** on a ticket, complaint or inspection page (or a pothole on the map) you can say "this" and it knows which record you mean, still only if you may see it
- **Things it answers:** my jobs / due next / overdue, my complaints, critical potholes, potholes to review, summary, worst roads, wards, teams, users, inspections, reports, and how-to answers (report a pothole, complaint statuses, open and assign tickets, finish a repair). Answers include links to the page
- **History:** one conversation per person is saved (newest 100 messages) and reloads with the page. The trash button deletes it. Nobody else can read it
- Questions are limited to 500 characters and 20 per minute per person. Text is always shown as plain text, never run as markup

API: `GET /api/chat` (saved conversation and suggested questions), `POST /api/chat` with `{ message, page? }`, `DELETE /api/chat`.

Stage 15 added:

- **Notification bell** in the header with the unread count (checked every minute and when you return to the tab). It opens the latest 8; each one is a plain link that marks it as read and opens the page it is about. "Mark all as read" and "See all notifications" work from the panel
- **Notification centre** (`/notifications`): all or unread only, 15 per page, mark one as read or unread, mark all as read. The dashboard's notification card links the same way. Everyone has it in the sidebar
- **Overdue reminders:** when a repair ticket passes its due date, the assigned worker and the staff get one reminder each (never two for the same ticket: the database enforces it). Other notifications (new complaint, critical pothole, ticket assigned, repair finished, complaint updated or resolved) are created at the moment they happen
- **Safe links:** a notification can only point to a page inside this site; anything else is dropped
- **Global search** in the header (Ctrl+K or "/" to jump in, arrow keys and Enter to pick; on phones the icon opens the search page) and a full results page at `/search?q=...`. It finds complaints, tickets, potholes (by id or road), roads, wards, and, where the role allows, teams, inspection drives and users. Results follow each role's permissions: a citizen finds only their own complaints and public potholes, a worker only their own and their team's tickets, and Super Admin accounts are never shown to admins
- Search text is matched as plain text (no regex or database operators), limited to 2–60 characters and 90 searches a minute per person

API: `GET /api/notifications`, `GET /api/notifications/count`, `PATCH /api/notifications/<id>`, `POST /api/notifications/read-all`, `GET /api/search?q=`; and the link `/notifications/go/<id>`.

Stage 16 added:

- **Your details:** change your own name and phone on `/settings`. Email, role and status are shown but only an administrator can change them. The name in the header updates straight away. The API ignores any other field (role, status, email, id), so nobody can promote themselves
- **Change password:** needs your current password and the new one twice. Wrong attempts are limited to 5 per 15 minutes. Afterwards every device is signed out (including this one) and you sign in again with the new password
- **Sign out on all devices** (with a confirm step): every sign-in of yours stops working. This works through a `sessionsValidAfter` time on your account, checked against the time each sign-in started. The same thing now happens when an administrator sets your password or when you finish a "forgot password" reset
- **Notification choices:** untick the kinds you do not want (only the ones that apply to your role are listed). Hidden notifications are not deleted: they just stay out of the bell, the list, the unread count and the dashboard
- **Download my data:** a JSON file with your details, your complaints, tickets assigned to you and your notifications. It never includes password data and never anyone else's records (10 downloads per 15 minutes)
- **Account card** (email, role, status, member since, last sign-in), the existing Appearance and Access cards, and a Settings link in the account menu
- **System card, Super Admin only:** build stage, environment, database name, upload folder, and whether the demo sign-in buttons and on-screen reset links are switched on, with a warning if they are on in production

API: `GET/PATCH /api/me`, `POST /api/me/password`, `DELETE /api/me/sessions`, `PATCH /api/me/preferences`, `GET /api/me/export`.

Stage 17 added:

- **Security headers** on every response (`next.config.mjs`): Content-Security-Policy (no framing, only same-origin scripts/connections, map tiles only from OpenStreetMap), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and HSTS in production. The `X-Powered-By` header is removed
- **Error pages:** `app/global-error.jsx` (if the root layout itself crashes) alongside the existing error and 404 pages
- **Accessibility:** an automated axe-core (WCAG 2 A and AA) scan of every page each role can reach found colour-contrast problems (teal links and buttons, grey help text, the sidebar section labels and logo). Colours were darkened in `app/globals.css` until the scan reports zero serious or critical issues. The skip-to-content link is checked as the first Tab stop
- **Dead-link crawl:** for Super Admin, Admin, Officer and Citizen, every sidebar and header link and the links inside each page were opened: none returned an error status
- **Real status codes kept:** a page-wide loading skeleton was tried and removed, because streaming a page starts the response as 200 before a permission or not-found check can say 403/404. Only the Users page keeps its skeleton

Not changed: the rare hydration warning (#418) below. It was measured at about 1 load in 60 on the dashboard of the production build, never in development, and I did not find its cause.

Stage 18 added:

- **Photo storage that works on Vercel:** `STORAGE_DRIVER=database` keeps uploaded photos in an `uploads` collection in MongoDB. It is the default in production; `disk` stays the default in development. Only `services/fileStorage.js` knew about storage, so nothing else changed. Photos are still served only to signed-in users
- **Upload limit lowered from 5 MB to 4 MB**, because Vercel rejects request bodies over 4.5 MB
- **`GET /api/health`:** public, returns only `{status, database}` (200 when the database answers, 503 otherwise), never cached. For uptime monitors
- **`npm run check-env`:** fails on a missing or weak `AUTH_SECRET`, a missing/local database in production, or disk storage in production; warns about the demo flags
- **`DEPLOYMENT.md`:** step-by-step GitHub, MongoDB Atlas and Vercel guide, including seeding and an honest list of what a free deployment cannot do

I could not deploy to Vercel or Atlas from here, so the deployment steps are written from the platforms' documented behaviour and are untested. What was tested: a production build, the health endpoint, the environment checker, and a photo upload and read-back through the database driver (on a MongoDB-compatible local database, not Atlas).

All 18 stages are built. Deployment steps are in [DEPLOYMENT.md](DEPLOYMENT.md). Permissions for a feature live in `lib/permissions.js`.

## Setup

> **Quick start for a new computer: follow [SETUP.md](SETUP.md)** (installs, MongoDB options, `.env.local`, troubleshooting).


Requires Node.js 20.6 or newer.

```bash
npm install
cp .env.example .env.local        # on Windows: copy .env.example .env.local
```

Edit `.env.local`:

1. `MONGODB_URI` - local (`mongodb://127.0.0.1:27017/roadguard`) or MongoDB Atlas
   (`mongodb+srv://user:password@cluster.mongodb.net/roadguard`).
   Atlas: add your IP under Network Access, and URL-encode special characters in the password.
2. `AUTH_SECRET` - run `npx auth secret`, or
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`

Then fill the database with demo data (accounts, roads, potholes, complaints, tickets ...) and start the app:

```bash
npm run seed
npm run dev
```

Open http://localhost:3000

## Demo accounts (development only)

Created by `npm run seed` (it also creates 12 more demo people: another admin, officer, 7 field workers and 3 citizens,
`admin2@`, `officer2@`, `worker2@` ... `worker8@`, `citizen2@` ... `citizen4@` at roadguard.ai). All share the public demo password `Demo@12345`.
Never use these on a real system.

| Role | Email |
|---|---|
| Super Admin | superadmin@roadguard.ai |
| Municipal Admin | admin@roadguard.ai |
| Inspection Officer | officer@roadguard.ai |
| Field Worker | worker@roadguard.ai |
| Citizen | citizen@roadguard.ai |

## Database

```text
Ward  <- Road  <- Pothole <- Complaint (reporter: User)
                    ^
                    |
             MaintenanceTicket -> Team -> User (field workers)
Vehicle -> Inspection -> Pothole        Notification -> User        ChatConversation -> User
```

Relationship chain: User (citizen) -> Complaint -> Pothole -> MaintenanceTicket -> Team.
Complaints and tickets keep a `timeline`: every status change with who, when and a note.
Pictures are stored as a URL/path only, never inside the MongoDB document.

Demo data created by `npm run seed` (every record has `isDemo: true`; the script removes and rebuilds only those):

| Collection | Records |
|---|---:|
| Users (demo) | 17 |
| Wards / Roads | 8 / 12 |
| Teams / Vehicles / Inspections | 5 / 5 / 5 |
| Potholes | 36 (4 critical, 9 high, 14 medium, 9 low) |
| Complaints | 28 |
| Maintenance tickets | 29 |
| Notifications | 22 |

All of it is invented for demonstration (Jalandhar-style place names, no real people or reports).
The seed refuses to run when `NODE_ENV=production` (add `--force` to override) and stops if real
(non-demo) potholes, complaints, tickets or inspections already exist.

## Password reset without email

Email delivery is not built yet, so the app never claims to have sent an email.
In development the reset link is shown on screen. In production the forgot-password page
reports that email is not configured, unless you set `DEV_RESET_LINKS=true` for a demo deployment.

## Who can do what

| Permission | Super Admin | Municipal Admin | Officer | Field Worker | Citizen |
|---|:-:|:-:|:-:|:-:|:-:|
| Open dashboard and settings | yes | yes | yes | yes | yes |
| View users | yes | yes | no | no | no |
| See database record counts (dashboard card) | yes | yes | no | no | no |
| Upload photos for AI detection and save results | yes | yes | yes | no | no |
| Open the road map | yes | yes | yes | yes | yes |
| See unreviewed and rejected potholes on the map | yes | yes | yes | no | no |
| Confirm or reject detected potholes | yes | yes | yes | no | no |
| Report a road problem (complaint) | yes | no | no | no | yes |
| See every complaint, verify or reject it | yes | yes | yes | no | no |
| See your own complaints | yes | yes | yes | yes | yes |
| Open tickets, assign teams, check finished repairs | yes | yes | yes | no | no |
| See every ticket | yes | yes | yes | no | no |
| See own / team tickets and do the repair on tickets assigned to you | yes* | no | no | yes | no |
| See and plan inspection drives, run your own (admins run any) | yes | yes | yes | no | no |
| See vehicles | yes | yes | yes | no | no |
| Add vehicles and change their status or officer | yes | yes | no | no | no |
| Create users, change their details, role, status or password | yes | below own rank only | no | no | no |
| Delete users that have no records | yes | no | no | no | no |
| Open Analytics | yes | yes | yes | no | no |
| Open your notifications | yes | yes | yes | yes | yes |
| Edit own profile, change own password, choose notifications | yes | yes | yes | yes | yes |
| See the System card on Settings | yes | no | no | no | no |
| Search (results follow each role's permissions) | yes | yes | yes | yes | yes |
| Use the assistant (answers only from data the role may see) | yes | yes | yes | yes | yes |
| Create, download and print reports | yes | yes | yes | no | no |
| See teams (field workers: own team only) | yes | yes | yes | own | no |
| Create, edit and delete teams | yes | yes | no | no | no |

## Known limitations (fixed in later stages)

- Rate-limit counters live in server memory. Use a shared store (Redis) for real production.
- Uploaded photos live in MongoDB in production (4 MB each). For a very large site use S3 or Cloudinary (only `services/fileStorage.js` changes).
- *Super Admin holds every permission, but a repair can only be done by the worker the ticket is assigned to.
- Ticket overdue notifications are not generated yet (Stage 15). Overdue tickets are flagged on the list and the dashboards.
- Complaint ids on the dashboards open the complaint, but some other dashboard lists are not clickable yet. Notifications cannot be opened or marked read until Stage 15.
- Complaint photos are served to any signed-in user who has the (unguessable) file name, like detection photos.
- The seed data has no pothole photos (the `image` field is empty). Photos exist only for potholes saved from an AI detection scan (Stage 6).
- Temporary passwords for new users are not emailed (email arrives later) and users are not forced to change them until Stage 16 (Settings and Profile).
- One team per worker is enforced in application code, not by a database index, so two simultaneous requests could in rare cases put a worker in two teams.
- Rare React hydration warning (#418) on some pages of the production build; harmless to use. Investigated in Stage 17 (about 1 in 60 dashboard loads, none seen in development); cause not found.

- Analytics reads the needed fields and counts in the application, which is fine for a city-sized dataset; very large data would need database aggregations. Overdue tickets are counted as of today, not as they were in the past.
- Reports are real-time tables and CSV files only: there is no server-made PDF. Use Print and choose Save as PDF in the browser.
- Report downloads are not logged yet.
- The assistant understands set phrases and ids, not free language. Questions outside its list get a polite "I did not understand" with examples. A real language model could be plugged into `services/chatService.js` later; the permission checks would stay.
- The assistant's question limit is counted in server memory, like the other rate limits.
- There is no background scheduler: overdue reminders are created when someone opens the app (at most once every 5 minutes, `NOTIFY_SWEEP_SECONDS`), so a reminder can arrive a few minutes after the deadline, and only if someone is using the app.
- Notifications are only shown inside the app. Email, SMS and push messages are not built.
- Search is a simple text match, not a ranked search engine, and the search limit is counted in server memory like the other rate limits.
- Changing your email address is not built (it would need email verification). Ask an administrator.
- There is no profile photo; the header shows your initials.
- "Sign out on all devices" works by time: a sign-in that started before the moment you pressed the button is refused. There is no list of devices.
- The password-change attempt limit is counted in server memory like the other rate limits.

## Project structure

```text
auth.config.js          edge-safe auth rules (who may open which page)
auth.js                 Auth.js setup + database login (bcrypt)
middleware.js           runs before every request; blocks logged-out visitors
app/
  layout.jsx            root layout: fonts, theme + toast providers
  page.jsx              landing page
  (auth)/               login, register, forgot-password, reset-password
  (app)/                pages with sidebar + header (login required)
  (app)/users/          user list, add form (/new) and account page (/<id>)
  (app)/reports/        report picker, preview, CSV link and print (needs reports.view)
  (app)/analytics/      charts and tables (needs analytics.view)
  (app)/teams/          team list, create (/new), team page (/<id>) and edit (/<id>/edit)
  (app)/complaints/     list, report form (/new) and detail page (/CMP-1001)
  (app)/inspections/    drives list, plan form (/new), drive page (/INS-2001)
  (app)/vehicles/       vehicle list and (for admins) add / edit
  (app)/tickets/        list, new-ticket form (/new) and detail page with the workflow (/TKT-3001)
  (app)/forbidden.jsx   the 403 Access Denied page
  api/auth/             [...nextauth], register, forgot-password, reset-password, end-session
  api/users/            list and create, detail (GET), edit (PATCH), delete (DELETE)
  api/teams/            list and create, detail, edit, delete
  api/notifications/    list, count, mark read, mark all read
  api/search/           GET search
  notifications/go/     link that marks a notification read, then opens its page
  (app)/notifications/  notification centre
  (app)/search/         search results page
  api/me/               own profile, password, sign out everywhere, preferences, data export
  api/chat/             GET history, POST a question, DELETE the conversation
  api/analytics/        GET numbers for the Analytics page
  api/reports/[type]/   GET a report as JSON or CSV
  actions/auth.js       server action for logout
components/
  map/  detection/
  auth/  providers/  layout/  landing/  dashboard/  settings/  ui/
lib/
  permissions.js        the permission table + role hierarchy (single source of truth)
  authz.js              server guards for pages and API routes
  db.js                 MongoDB connection (cached)
  validators.js         zod schemas shared by browser and server
  rateLimit.js  roles.js  routes.js  navigation.js  stages.js  demoAccounts.mjs
lib/constants.js  ids.js  format.js    allowed values + labels, id generator, formatting
models/                 one file per collection (index.js exports them all)
services/               mapService.js (map data + review), detectionService.js (analyzer + scans), fileStorage.js, roadService.js, userService.js (user rules), statsService.js (record counts), dashboardService.js (dashboard numbers)
scripts/seed.mjs        demo data           scripts/db-status.mjs   record counts
```

- Accessibility was checked with an automated scanner (axe-core) plus the skip link; it cannot replace a manual screen-reader review. The Content-Security-Policy allows inline scripts because Next.js injects some; a nonce-based policy would be stricter.
