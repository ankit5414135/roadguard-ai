# Deploying RoadGuard AI (GitHub + MongoDB Atlas + Vercel)

Everything here uses free tiers. Total time: about 30 minutes.

## 1. Check the project locally

```bash
npm install
npm run build          # must finish without errors
```

## 2. Put the code on GitHub

```bash
git init
git add .
git commit -m "RoadGuard AI"
git branch -M main
git remote add origin https://github.com/<you>/roadguard-ai.git
git push -u origin main
```

`.gitignore` already excludes `.env.local`, `node_modules`, `.next` and `storage`. Never commit secrets.

## 3. Create the database (MongoDB Atlas)

1. Create a free **M0** cluster at <https://www.mongodb.com/atlas>.
2. **Database Access** → add a user with a strong password (read/write to any database).
3. **Network Access** → allow `0.0.0.0/0`. Vercel does not use fixed IP addresses, so this is required on the free tier. The database user's password is then your protection: make it long and random.
4. **Connect** → *Drivers* → copy the `mongodb+srv://...` string and add the database name before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/roadguard?retryWrites=true&w=majority`
   (URL-encode special characters in the password.)

## 4. Create the Vercel project

1. <https://vercel.com> → **Add New → Project** → import the GitHub repository. Framework: Next.js (detected automatically).
2. Add **Environment Variables** (Production):

| Name | Value |
| --- | --- |
| `MONGODB_URI` | the Atlas string from step 3 |
| `AUTH_SECRET` | a random value, 32+ characters: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `STORAGE_DRIVER` | `database` (this is already the default in production) |
| `DEMO_LOGIN` | `true` only if you want the one-click demo buttons on a portfolio site |
| `DEV_RESET_LINKS` | `true` only for a demo site (email is not built; see warning below) |

`AUTH_URL` is not needed on Vercel.

3. **Deploy.**

## 5. Load the demo data (once)

The seed script refuses to run in production unless you pass `--force`. From your own computer, pointing at Atlas:

```bash
MONGODB_URI="mongodb+srv://..." node scripts/seed.mjs --force
```

It removes and recreates only records marked `isDemo`. Demo accounts use the password `Demo@12345`, which is public: **use them only on a demo site**. For a real site, do not seed. Create the first Super Admin by registering and then promoting that user in Atlas (`role: "super_admin"`), and delete the demo accounts.

## 6. Check the deployment

- `https://<your-site>/api/health` should show `{"status":"ok","database":"up"}`. Use this URL in an uptime monitor.
- Sign in as a demo user, run an AI detection upload and open the saved photo (this proves photo storage works).
- `npm run check-env` (with the same variables set locally) lists missing or risky settings before you deploy.

## Things to know

- **Photos** are stored in the `uploads` collection of MongoDB (4 MB each; Vercel rejects larger request bodies). Atlas M0 has 512 MB in total. For heavy use, move to S3 or Cloudinary: only `services/fileStorage.js` changes.
- **Rate limits and the overdue-notification timer** keep their counters in server memory. On Vercel each serverless instance has its own memory, so limits are per instance, not global. Use Redis (for example Upstash) for strict limits.
- **No email.** Password reset shows its link on screen only when `DEV_RESET_LINKS=true`. With it off, a reset request cannot deliver the link, so real users cannot reset passwords until an email provider is added. With it on, anyone who knows an email address can take over that account. Choose deliberately; keep it on only for demos.
- **Detection is image analysis, not a trained neural network** and the assistant is rule-based, not an LLM (see earlier stages).
- **Custom domain:** add it under Vercel → Settings → Domains.
