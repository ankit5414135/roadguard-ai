// Your own account: profile, password, notification choices, signing out everywhere, and a copy of your data.
// Everything here acts on the signed-in person only: the id always comes from the session, never from the request.

import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { typesForRole } from "@/lib/notificationTypes";
import { Complaint, DetectionScan, Notification, Ticket, User } from "@/models";
import { storageDriver } from "./fileStorage.js";

const fail = (status, error, fieldErrors) => ({ status, body: { error, ...(fieldErrors ? { fieldErrors } : {}) } });
const ok = (body, status = 200) => ({ status, body });

function toAccount(doc) {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    phone: doc.phone || "",
    role: doc.role,
    status: doc.status,
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
    lastLoginAt: doc.lastLoginAt ? doc.lastLoginAt.toISOString() : null,
    mutedTypes: doc.mutedNotificationTypes || [],
    notificationTypes: typesForRole(doc.role),
  };
}

export async function getAccount(user) {
  await connectDB();
  const doc = await User.findById(user.id).lean();
  return doc ? toAccount(doc) : null;
}

export async function updateProfile(user, changes) {
  await connectDB();
  const doc = await User.findById(user.id);
  if (!doc) return fail(404, "Account not found.");
  if (changes.name !== undefined) doc.name = changes.name;
  if (changes.phone !== undefined) doc.phone = changes.phone;
  await doc.save();
  return ok({ account: toAccount(doc) });
}

// Needs the current password (so a stolen, still-open browser cannot take over the account).
// Signs out every device, including this one: the person signs in again with the new password.
export async function changePassword(user, { currentPassword, newPassword }) {
  await connectDB();
  const doc = await User.findById(user.id).select("+passwordHash");
  if (!doc) return fail(404, "Account not found.");
  if (!(await bcrypt.compare(currentPassword, doc.passwordHash))) return fail(400, "That is not your current password.", { currentPassword: "Current password is incorrect" });
  doc.passwordHash = await bcrypt.hash(newPassword, 12);
  doc.sessionsValidAfter = new Date();
  doc.resetTokenHash = undefined; // an old "forgot password" link must not work after this
  doc.resetTokenExpires = undefined;
  await doc.save();
  return ok({ message: "Password changed. Please sign in again." });
}

export async function signOutEverywhere(user) {
  await connectDB();
  await User.updateOne({ _id: user.id }, { $set: { sessionsValidAfter: new Date() } });
  return ok({ message: "Signed out on all devices." });
}

export async function savePreferences(user, { mutedTypes }) {
  await connectDB();
  const doc = await User.findById(user.id);
  if (!doc) return fail(404, "Account not found.");
  const allowed = typesForRole(doc.role);
  const bad = mutedTypes.filter((t) => !allowed.includes(t));
  if (bad.length) return fail(400, "Some of those do not apply to your role.", { mutedTypes: "Choose only from the types listed for your role" });
  // keep any earlier choice that is not on this role's list (for example after a role change), change only the listed ones
  const kept = (doc.mutedNotificationTypes || []).filter((t) => !allowed.includes(t));
  doc.mutedNotificationTypes = [...kept, ...mutedTypes];
  await doc.save();
  return ok({ account: toAccount(doc) });
}

// A copy of what the system holds about you (no password data).
export async function exportMyData(user) {
  await connectDB();
  const [doc, complaints, notifications, tickets, scans] = await Promise.all([
    User.findById(user.id).lean(),
    Complaint.find({ reporter: user.id }).sort({ createdAt: -1 }).select("complaintId category status description severity createdAt").lean(),
    Notification.find({ user: user.id }).sort({ createdAt: -1 }).limit(500).select("type title message link read createdAt").lean(),
    Ticket.find({ assignedTo: user.id }).sort({ createdAt: -1 }).select("ticketId issue status priority dueDate completedAt createdAt").lean(),
    DetectionScan.countDocuments({ uploadedBy: user.id }),
  ]);
  const iso = (d) => (d ? new Date(d).toISOString() : null);
  return {
    exportedAt: new Date().toISOString(),
    note: "Everything RoadGuard AI holds about your account. Password data is never included.",
    profile: (({ name, email, phone, role, status, createdAt, lastLoginAt }) => ({ name, email, phone: phone || "", role, status, createdAt: iso(createdAt), lastLoginAt: iso(lastLoginAt) }))(doc),
    preferences: { hiddenNotificationTypes: doc.mutedNotificationTypes || [] },
    complaints: complaints.map((c) => ({ id: c.complaintId, type: c.category, status: c.status, severity: c.severity || null, description: c.description, createdAt: iso(c.createdAt) })),
    ticketsAssignedToMe: tickets.map((t) => ({ id: t.ticketId, issue: t.issue, status: t.status, priority: t.priority, due: iso(t.dueDate), finished: iso(t.completedAt), createdAt: iso(t.createdAt) })),
    detectionScansUploaded: scans,
    notifications: notifications.map((n) => ({ type: n.type, title: n.title, message: n.message || "", link: n.link || "", read: Boolean(n.read), createdAt: iso(n.createdAt) })),
  };
}

// For the Super Admin's System card: facts about this installation, nothing secret.
export function getSystemInfo(stage) {
  return {
    stage,
    environment: process.env.NODE_ENV || "development",
    demoLogin: process.env.NODE_ENV !== "production" || process.env.DEMO_LOGIN === "true",
    devResetLinks: process.env.DEV_RESET_LINKS === "true",
    database: (() => { try { return new URL(process.env.MONGODB_URI || "").pathname.replace("/", "") || "(default)"; } catch { return "(not set)"; } })(),
    uploads: storageDriver() === "database" ? "MongoDB (uploads collection)" : process.env.UPLOAD_DIR ? "Custom folder (UPLOAD_DIR)" : "Local folder (storage/uploads)",
    sweepSeconds: Number(process.env.NOTIFY_SWEEP_SECONDS ?? 300),
  };
}
