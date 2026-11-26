// Notifications: the list, the unread count, mark as read, and the overdue reminder sweep.
//
// Most notifications are created at the moment something happens (a complaint arrives, a ticket is assigned ...),
// inside the service that does the work. Overdue reminders are different: nothing "happens" when a deadline passes,
// and this project has no background scheduler. So `sweepOverdue` runs when someone opens the app and asks for
// notifications (at most once per NOTIFY_SWEEP_SECONDS, default 300). It is safe to run any number of times:
// the unique index on (user, dedupeKey) means a person gets one reminder per overdue ticket.

import { connectDB } from "@/lib/db";
import { Notification, Ticket, User } from "@/models";

// Types this person chose to hide. They stay in the database; they are just not shown or counted.
async function visibleFilter(userId) {
  const doc = await User.findById(userId).select("mutedNotificationTypes").lean();
  const muted = doc?.mutedNotificationTypes || [];
  return muted.length ? { type: { $nin: muted } } : {};
}

const OID = /^[0-9a-fA-F]{24}$/;
const WORKING = ["open", "assigned", "in_progress", "on_hold"];
let lastSweep = 0;

// Only internal pages. Anything else (another site, "//evil.example", javascript:) becomes "no link".
export function safeLink(href) {
  return typeof href === "string" && href.startsWith("/") && !href.startsWith("//") && !href.includes("\\") ? href : "";
}

function toItem(n) {
  return { id: String(n._id), type: n.type, title: n.title, message: n.message || "", link: safeLink(n.link), read: Boolean(n.read), createdAt: n.createdAt.toISOString() };
}

export async function sweepOverdue({ force = false } = {}) {
  const interval = Number(process.env.NOTIFY_SWEEP_SECONDS ?? 300) * 1000;
  const now = Date.now();
  if (!force && now - lastSweep < interval) return { created: 0, skipped: true };
  lastSweep = now;
  await connectDB();

  const overdue = await Ticket.find({ status: { $in: WORKING }, dueDate: { $lt: new Date() } }).select("ticketId issue assignedTo").limit(500).lean();
  if (!overdue.length) return { created: 0 };
  const staff = (await User.find({ role: { $in: ["super_admin", "municipal_admin", "inspection_officer"] }, status: "active" }).select("_id").lean()).map((u) => String(u._id));

  const wanted = [];
  for (const t of overdue) {
    const recipients = new Set(staff);
    if (t.assignedTo) recipients.add(String(t.assignedTo));
    for (const user of recipients) wanted.push({ user, type: "ticket_overdue", title: `Ticket ${t.ticketId} is overdue`, message: (t.issue || "").slice(0, 300), link: `/tickets/${t.ticketId}`, dedupeKey: `overdue:${t.ticketId}` });
  }
  const existing = await Notification.find({ dedupeKey: { $in: [...new Set(wanted.map((w) => w.dedupeKey))] } }).select("user dedupeKey").lean();
  const have = new Set(existing.map((e) => `${e.user}|${e.dedupeKey}`));
  const fresh = wanted.filter((w) => !have.has(`${w.user}|${w.dedupeKey}`));
  if (!fresh.length) return { created: 0 };
  try {
    await Notification.insertMany(fresh, { ordered: false });
  } catch (err) {
    // two sweeps racing: the unique index rejected the duplicates, which is exactly what it is for
    const dup = err?.code === 11000 || (err?.writeErrors || []).every((e) => e?.code === 11000);
    if (!dup) throw err;
  }
  return { created: fresh.length };
}

export async function getUnreadCount(user) {
  await connectDB();
  return Notification.countDocuments({ user: user.id, read: false, ...(await visibleFilter(user.id)) });
}

export async function listNotifications(user, { filter = "all", page = 1, limit = 15 } = {}) {
  await connectDB();
  const visible = await visibleFilter(user.id);
  const match = { user: user.id, ...visible, ...(filter === "unread" ? { read: false } : {}) };
  const [total, unread, rows] = await Promise.all([
    Notification.countDocuments(match),
    Notification.countDocuments({ user: user.id, read: false, ...visible }),
    Notification.find(match).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  return { total, unread, page, pages: Math.max(1, Math.ceil(total / limit)), items: rows.map(toItem) };
}

// null when it does not exist or belongs to someone else (the same answer on purpose)
export async function setRead(user, id, read) {
  if (!OID.test(id)) return null;
  await connectDB();
  const n = await Notification.findOneAndUpdate({ _id: id, user: user.id }, { $set: { read } }, { returnDocument: "after" }).lean();
  return n ? toItem(n) : null;
}

export async function markAllRead(user) {
  await connectDB();
  const r = await Notification.updateMany({ user: user.id, read: false, ...(await visibleFilter(user.id)) }, { $set: { read: true } });
  return { updated: r.modifiedCount ?? 0 };
}

// Used by the /notifications/go/<id> link: mark as read and say where to go.
export async function openNotification(user, id) {
  const n = await setRead(user, id, true);
  return n ? n.link : null;
}
