// Everything the role dashboards show is calculated here, from the real collections.
// Nothing is typed in by hand: if the database is empty, the dashboards say so.
//
// Relative imports (not "@/") so plain Node can use this file too.

import mongoose from "mongoose";
import { connectDB } from "../lib/db.js";
import { Complaint, Inspection, Notification, Pothole, Road, Team, Ticket, User, Vehicle, Ward } from "../models/index.js";

// Potholes / tickets that still need work
const ACTIVE_POTHOLE = ["detected", "confirmed", "assigned", "in_progress"];
const ACTIVE_TICKET = ["open", "assigned", "in_progress", "on_hold"];
const PENDING_COMPLAINT = ["submitted", "ai_analysis", "under_review"];

const toId = (value) => new mongoose.Types.ObjectId(value);

// { critical: 4, high: 9 ... } from a "group by field" query
async function countBy(Model, field, match = {}) {
  const rows = await Model.aggregate([{ $match: match }, { $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}

const sum = (object, keys) => keys.reduce((total, key) => total + (object[key] || 0), 0);
const round1 = (n) => Math.round(n * 10) / 10;

// Last 6 calendar months (UTC), oldest first: [{ label: "Jun", value: 7 }, ...]
function monthlyCounts(dates, months = 6) {
  const now = new Date();
  const buckets = [];
  for (let i = months - 1; i >= 0; i--) {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    buckets.push({ start, label: start.toLocaleString("en-US", { month: "short", timeZone: "UTC" }), value: 0 });
  }
  for (const date of dates) {
    for (let i = buckets.length - 1; i >= 0; i--) {
      if (date >= buckets[i].start) { buckets[i].value++; break; }
    }
  }
  return buckets.map(({ label, value }) => ({ label, value }));
}

async function notificationsFor(userId) {
  const muted = ((await User.findById(userId).select("mutedNotificationTypes").lean())?.mutedNotificationTypes) || []; // types this person chose to hide
  const visible = muted.length ? { type: { $nin: muted } } : {};
  const [unread, latest] = await Promise.all([
    Notification.countDocuments({ user: userId, read: false, ...visible }),
    Notification.find({ user: userId, ...visible }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);
  return { unread, latest };
}

const potholeCard = (p) => ({
  id: String(p._id),
  potholeId: p.potholeId,
  severity: p.severity,
  status: p.status,
  road: p.road?.name || "Unknown road",
  ward: p.ward?.number,
  detectedAt: p.detectedAt,
});

const ticketCard = (t) => ({
  id: String(t._id),
  ticketId: t.ticketId,
  issue: t.issue,
  severity: t.severity,
  status: t.status,
  road: t.road?.name || "Unknown road",
  ward: t.ward?.number,
  dueDate: t.dueDate,
  assignedTeam: t.assignedTeam?.name,
});

// ---------------------------------------------------------------------------------------------
// Municipal Admin and Super Admin: the whole city
// ---------------------------------------------------------------------------------------------
export async function getAdminDashboard() {
  await connectDB();
  const now = new Date();

  const [potholeStatus, potholeSeverity, activeSeverity, ticketStatus, complaintStatus, overdue, resolvedTickets, costRows, roads, wards, activeByWard, recent, detectedDates] =
    await Promise.all([
      countBy(Pothole, "status"),
      countBy(Pothole, "severity"),
      countBy(Pothole, "severity", { status: { $in: ACTIVE_POTHOLE } }),
      countBy(Ticket, "status"),
      countBy(Complaint, "status"),
      Ticket.countDocuments({ status: { $in: ACTIVE_TICKET }, dueDate: { $lt: now } }),
      Ticket.find({ completedAt: { $exists: true } }).select("createdAt completedAt").lean(),
      Ticket.find({ status: { $in: ["resolved", "closed"] }, repairCost: { $exists: true } }).select("repairCost").lean(),
      Road.find().populate("ward", "number name").sort({ healthScore: 1 }).lean(),
      Ward.find().sort({ number: 1 }).lean(),
      countBy(Pothole, "ward", { status: { $in: ACTIVE_POTHOLE } }),
      Pothole.find({ status: { $in: ACTIVE_POTHOLE } }).sort({ detectedAt: -1 }).limit(6).populate("road", "name").populate("ward", "number").lean(),
      Pothole.find().select("detectedAt").lean(),
    ]);

  const totalPotholes = Object.values(potholeStatus).reduce((a, b) => a + b, 0);
  const totalTickets = Object.values(ticketStatus).reduce((a, b) => a + b, 0);
  const totalComplaints = Object.values(complaintStatus).reduce((a, b) => a + b, 0);

  const resolutionDays = resolvedTickets.map((t) => (t.completedAt - t.createdAt) / 864e5);

  return {
    kpis: {
      totalPotholes,
      activePotholes: sum(potholeStatus, ACTIVE_POTHOLE),
      criticalActive: activeSeverity.critical || 0,
      repaired: potholeStatus.repaired || 0,
      awaitingAssignment: potholeStatus.confirmed || 0,
      openTickets: sum(ticketStatus, ACTIVE_TICKET),
      overdueTickets: overdue,
      totalTickets,
      pendingComplaints: sum(complaintStatus, PENDING_COMPLAINT),
      totalComplaints,
      avgResolutionDays: resolutionDays.length ? round1(resolutionDays.reduce((a, b) => a + b, 0) / resolutionDays.length) : null,
      totalRepairCost: costRows.reduce((total, t) => total + t.repairCost, 0),
      avgRoadHealth: roads.length ? Math.round(roads.reduce((total, r) => total + r.healthScore, 0) / roads.length) : null,
    },
    potholeStatus,
    activeSeverity,
    ticketStatus,
    complaintStatus,
    wardLoad: wards.map((ward) => ({ number: ward.number, name: ward.name, value: activeByWard[ward._id] || 0 })),
    worstRoads: roads.slice(0, 5).map((r) => ({ id: String(r._id), name: r.name, ward: r.ward?.number, healthScore: r.healthScore })),
    trend: monthlyCounts(detectedDates.map((p) => p.detectedAt)),
    recent: recent.map(potholeCard),
  };
}

// ---------------------------------------------------------------------------------------------
// Inspection Officer: things waiting for a decision, and their own vehicles
// ---------------------------------------------------------------------------------------------
export async function getOfficerDashboard(userId) {
  await connectDB();
  const me = toId(userId);

  const [toReview, toReviewCount, complaintsToReview, complaintsToReviewCount, toVerify, toVerifyCount, myDrives, myVehicles, myDetected, notifications] =
    await Promise.all([
      Pothole.find({ status: "detected" }).sort({ detectedAt: 1 }).limit(6).populate("road", "name").populate("ward", "number").lean(),
      Pothole.countDocuments({ status: "detected" }),
      Complaint.find({ status: { $in: PENDING_COMPLAINT } }).sort({ createdAt: 1 }).limit(6).populate("road", "name").populate("ward", "number").lean(),
      Complaint.countDocuments({ status: { $in: PENDING_COMPLAINT } }),
      Ticket.find({ status: "resolved" }).sort({ completedAt: 1 }).limit(6).populate("road", "name").populate("ward", "number").populate("assignedTeam", "name").lean(),
      Ticket.countDocuments({ status: "resolved" }),
      Inspection.find({ officer: me, status: { $in: ["in_progress", "planned"] } }).populate("vehicle", "vehicleId").sort({ startedAt: -1 }).lean({ virtuals: true }),
      Vehicle.find({ assignedOfficer: me }).sort({ vehicleId: 1 }).lean(),
      Pothole.countDocuments({ detectedBy: me }),
      notificationsFor(me),
    ]);

  return {
    toReview: toReview.map(potholeCard),
    toReviewCount,
    complaintsToReview: complaintsToReview.map((c) => ({
      id: String(c._id), complaintId: c.complaintId, category: c.category, status: c.status,
      road: c.road?.name || c.roadName || "Unknown road", ward: c.ward?.number, createdAt: c.createdAt,
    })),
    complaintsToReviewCount,
    toVerify: toVerify.map(ticketCard),
    toVerifyCount,
    drives: myDrives.map((d) => ({
      id: String(d._id), inspectionId: d.inspectionId, routeName: d.routeName, status: d.status,
      vehicle: d.vehicle?.vehicleId, totalKm: d.totalKm, coveredKm: d.coveredKm, potholesFound: d.potholesFound,
      imagesCaptured: d.imagesCaptured, lastSyncAt: d.lastSyncAt, scheduledFor: d.scheduledFor,
      progress: d.totalKm > 0 ? Math.min(100, Math.round((d.coveredKm / d.totalKm) * 100)) : 0,
    })),
    vehicles: myVehicles.map((v) => ({ id: String(v._id), vehicleId: v.vehicleId, registrationNumber: v.registrationNumber, status: v.status, currentRoute: v.currentRoute })),
    myDetected,
    notifications,
  };
}

// ---------------------------------------------------------------------------------------------
// Field Worker: my repair jobs
// ---------------------------------------------------------------------------------------------
export async function getWorkerDashboard(userId) {
  await connectDB();
  const me = toId(userId);
  const now = new Date();

  const [teams, mine, notifications] = await Promise.all([
    Team.find({ members: me }).populate("leader", "name").lean(),
    Ticket.find({ assignedTo: me }).sort({ dueDate: 1 }).populate("road", "name").populate("ward", "number").populate("assignedTeam", "name").lean(),
    notificationsFor(me),
  ]);

  const active = mine.filter((t) => ACTIVE_TICKET.includes(t.status));
  const done = mine.filter((t) => ["resolved", "closed"].includes(t.status));

  return {
    teams: teams.map((t) => ({ id: String(t._id), name: t.name, leader: t.leader?.name, memberCount: t.members.length })),
    counts: {
      active: active.length,
      overdue: active.filter((t) => t.dueDate < now).length,
      onHold: mine.filter((t) => t.status === "on_hold").length,
      completed: done.length,
    },
    active: active.map(ticketCard),
    recentlyDone: done.slice(-3).reverse().map(ticketCard),
    notifications,
  };
}

// ---------------------------------------------------------------------------------------------
// Citizen: my complaints, plus a small public snapshot
// ---------------------------------------------------------------------------------------------
export async function getCitizenDashboard(userId) {
  await connectDB();
  const me = toId(userId);

  const [complaints, repairedCity, notifications] = await Promise.all([
    Complaint.find({ reporter: me }).sort({ createdAt: -1 }).lean(),
    Pothole.countDocuments({ status: "repaired" }),
    notificationsFor(me),
  ]);

  const mineByStatus = {};
  for (const c of complaints) mineByStatus[c.status] = (mineByStatus[c.status] || 0) + 1;

  return {
    counts: {
      total: complaints.length,
      waiting: sum(mineByStatus, PENDING_COMPLAINT),
      inProgress: sum(mineByStatus, ["verified", "assigned", "in_progress"]),
      resolved: sum(mineByStatus, ["resolved", "closed"]),
      rejected: mineByStatus.rejected || 0,
    },
    recent: complaints.slice(0, 6).map((c) => ({
      id: String(c._id), complaintId: c.complaintId, category: c.category, status: c.status,
      description: c.description, roadName: c.roadName, createdAt: c.createdAt,
      lastUpdate: c.timeline?.length ? c.timeline[c.timeline.length - 1] : null,
    })),
    repairedCity,
    notifications,
  };
}
