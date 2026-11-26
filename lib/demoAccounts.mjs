// DEMO ACCOUNTS ONLY. This password is public and must never be used on a real system.
// It is a .mjs file so both the Next.js app and the plain-Node seed script can import it.
export const DEMO_PASSWORD = "Demo@12345";

export const demoAccounts = [
  { label: "Super Admin", name: "Demo Super Admin", email: "superadmin@roadguard.ai", role: "super_admin" },
  { label: "Admin", name: "Demo Municipal Admin", email: "admin@roadguard.ai", role: "municipal_admin" },
  { label: "Officer", name: "Demo Inspection Officer", email: "officer@roadguard.ai", role: "inspection_officer" },
  { label: "Field Worker", name: "Demo Field Worker", email: "worker@roadguard.ai", role: "field_worker" },
  { label: "Citizen", name: "Demo Citizen", email: "citizen@roadguard.ai", role: "citizen" },
];
