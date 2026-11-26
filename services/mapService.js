// Everything the road map needs: which potholes a person may see, the filters, and reviewing.
// Relative imports so plain Node scripts can use it too.

import mongoose from "mongoose";
import { connectDB } from "../lib/db.js";
import { POTHOLE_STATUSES } from "../lib/constants.js";
import { can, PERMISSIONS } from "../lib/permissions.js";
import { Pothole, Road, Ticket, Ward } from "../models/index.js";
import { recalculateRoadHealth } from "./roadService.js";

// People without "potholes.viewPending" (field workers, citizens) only see potholes that an officer has confirmed.
// Detections still waiting for review, and rejected ones, are internal.
const PUBLIC_STATUSES = ["confirmed", "assigned", "in_progress", "repaired"];
export const MAP_LIMIT = 1000;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function countBy(match, field) {
  const rows = await Pothole.aggregate([{ $match: match }, { $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}

export function getVisibleStatuses(role) {
  return can(role, PERMISSIONS.POTHOLES_VIEWPENDING) ? POTHOLE_STATUSES : PUBLIC_STATUSES;
}

// filters: the output of mapFilterSchema. Returns markers, plus counts for the same filter.
export async function getMapPotholes(user, filters = {}) {
  await connectDB();
  const visible = getVisibleStatuses(user.role);
  const requested = filters.status?.length ? filters.status.filter((s) => visible.includes(s)) : visible;

  const match = { status: { $in: requested } };
  if (filters.severity?.length) match.severity = { $in: filters.severity };
  if (filters.road) match.road = new mongoose.Types.ObjectId(filters.road);
  if (filters.ward) {
    const ward = await Ward.findOne({ number: filters.ward }).select("_id").lean();
    match.ward = ward ? ward._id : new mongoose.Types.ObjectId(); // unknown ward: matches nothing
  }
  if (filters.days) match.detectedAt = { $gte: new Date(Date.now() - filters.days * 864e5) };
  if (filters.q) match.potholeId = { $regex: escapeRegex(filters.q), $options: "i" };

  const [total, rows, bySeverity, byStatus] = await Promise.all([
    Pothole.countDocuments(match),
    Pothole.find(match).sort({ detectedAt: -1 }).limit(MAP_LIMIT).populate("road", "name").populate("ward", "number name").lean(),
    countBy(match, "severity"),
    countBy(match, "status"),
  ]);

  // Staff also learn which potholes already have an open repair ticket (so the map can link to it)
  const tickets = can(user.role, PERMISSIONS.TICKETS_VIEWALL) ? await ticketsFor(rows) : {};

  return {
    total,
    truncated: total > rows.length,
    canCreateTicket: can(user.role, PERMISSIONS.TICKETS_CREATE),
    bySeverity,
    byStatus,
    canReview: can(user.role, PERMISSIONS.POTHOLES_REVIEW),
    potholes: rows.map((p) => ({ ...toMarker(p), ticket: tickets[String(p._id)] || null })),
  };
}

async function ticketsFor(rows) {
  const ids = rows.filter((p) => ["confirmed", "assigned", "in_progress", "repaired"].includes(p.status)).map((p) => p._id);
  if (!ids.length) return {};
  const found = await Ticket.find({ activeFor: { $in: ids } }).select("ticketId status activeFor").lean();
  return Object.fromEntries(found.map((t) => [String(t.activeFor), { ticketId: t.ticketId, status: t.status }]));
}

function toMarker(p) {
  return {
    id: String(p._id),
    potholeId: p.potholeId,
    latitude: p.latitude,
    longitude: p.longitude,
    severity: p.severity,
    status: p.status,
    source: p.source,
    confidence: p.confidence ?? null,
    sizeLengthM: p.sizeLengthM ?? null,
    sizeWidthM: p.sizeWidthM ?? null,
    image: p.image || "",
    road: p.road?.name || "Unknown road",
    wardNumber: p.ward?.number ?? null,
    wardName: p.ward?.name || "",
    detectedAt: p.detectedAt,
  };
}

// Dropdown options for the filter bar
export async function getMapFilterOptions() {
  await connectDB();
  const [wards, roads] = await Promise.all([Ward.find().sort({ number: 1 }).lean(), Road.find().sort({ name: 1 }).lean()]);
  return {
    wards: wards.map((w) => ({ number: w.number, name: w.name })),
    roads: roads.map((r) => ({ id: String(r._id), name: r.name })),
    // Where to centre the map when there are no potholes: the middle of the known roads
    center: roads.length
      ? { latitude: roads.reduce((a, r) => a + r.latitude, 0) / roads.length, longitude: roads.reduce((a, r) => a + r.longitude, 0) / roads.length }
      : null,
  };
}

// One pothole by its public id ("PTH-1031"), if this person may see it.
export async function getMapPothole(user, potholeId) {
  await connectDB();
  const p = await Pothole.findOne({ potholeId, status: { $in: getVisibleStatuses(user.role) } }).populate("road", "name").populate("ward", "number name").lean();
  return p ? toMarker(p) : null;
}

// Officer decision on a pothole that is still "detected".
// Returns { pothole } or { error, status }.
export async function reviewPothole(user, potholeId, decision) {
  await connectDB();
  const pothole = await Pothole.findOne({ potholeId }).select("_id status road").lean();
  if (!pothole) return { error: "Pothole not found.", status: 404 };
  if (pothole.status !== "detected") return { error: "This pothole was already reviewed.", status: 409 };

  // The filter repeats "status: detected", so if two officers decide at the same moment only one change is applied.
  const result = await Pothole.updateOne(
    { _id: pothole._id, status: "detected" },
    { $set: { status: decision === "confirm" ? "confirmed" : "rejected", reviewedBy: user.id, reviewedAt: new Date() } }
  );
  if (result.modifiedCount !== 1) return { error: "This pothole was already reviewed.", status: 409 };

  await recalculateRoadHealth(pothole.road); // a rejected pothole stops counting against the road
  return { pothole: await getMapPothole(user, potholeId) };
}
