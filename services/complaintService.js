// Everything about citizen complaints: filing, listing, details and the officer's decision.
// Relative imports so plain Node scripts can use it too.

import mongoose from "mongoose";
import { connectDB } from "../lib/db.js";
import { SEVERITIES } from "../lib/constants.js";
import { distanceKm } from "../lib/geo.js";
import { generateId } from "../lib/ids.js";
import { can, PERMISSIONS } from "../lib/permissions.js";
import { getRoleLabel } from "../lib/roles.js";
import { Complaint, Notification, Pothole, Road, Ticket, User } from "../models/index.js";
import { analyzeImage } from "./detectionService.js";
import { saveUpload } from "./fileStorage.js";
import { recalculateRoadHealth } from "./roadService.js";

export const PAGE_SIZE = 15;
export const NEAREST_ROAD_MAX_KM = 15; // farther than this and the system does not guess a road
export const DUPLICATE_RADIUS_M = 25; // a verified complaint this close to an open pothole is linked to it, not duplicated

const ACTIVE_POTHOLE = ["detected", "confirmed", "assigned", "in_progress"];
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const seesAll = (user) => can(user.role, PERMISSIONS.COMPLAINTS_VIEWALL);

// ---------------------------------------------------------------------------------------------
// Output shape
// ---------------------------------------------------------------------------------------------
// Citizens see "Inspection Officer" instead of a staff member's name; staff see names.
function describeActor(entry, viewer) {
  if (!entry.by) return "System";
  if (String(entry.by._id || entry.by) === viewer.id) return "You";
  if (!entry.by.name) return "Staff";
  return seesAll(viewer) ? `${entry.by.name} (${getRoleLabel(entry.by.role)})` : getRoleLabel(entry.by.role);
}

function serialize(c, viewer) {
  return {
    id: String(c._id),
    complaintId: c.complaintId,
    category: c.category,
    description: c.description,
    image: c.image || "",
    latitude: c.latitude,
    longitude: c.longitude,
    roadName: c.road?.name || c.roadName || "",
    wardNumber: c.ward?.number ?? null,
    wardName: c.ward?.name || "",
    severity: c.severity || null,
    aiConfidence: c.aiConfidence ?? null,
    status: c.status,
    reporter: seesAll(viewer) ? { name: c.reporter?.name || "Unknown" } : null,
    pothole: c.pothole?.potholeId ? { potholeId: c.pothole.potholeId, status: c.pothole.status } : null,
    timeline: (c.timeline || []).map((e) => ({ status: e.status, note: e.note, at: e.at, by: describeActor(e, viewer) })),
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

const populateAll = (query) =>
  query
    .populate("road", "name")
    .populate("ward", "number name")
    .populate("reporter", "name")
    .populate("pothole", "potholeId status")
    .populate("timeline.by", "name role");

// ---------------------------------------------------------------------------------------------
// Filing a complaint
// ---------------------------------------------------------------------------------------------
async function resolveRoad({ roadId, latitude, longitude }) {
  if (roadId) {
    const road = await Road.findById(roadId).lean();
    return road ? { road, how: "chosen" } : { error: "That road does not exist.", field: "roadId" };
  }
  const roads = await Road.find().lean();
  let best = null;
  for (const road of roads) {
    if (road.latitude == null) continue;
    const km = distanceKm(latitude, longitude, road.latitude, road.longitude);
    if (!best || km < best.km) best = { road, km };
  }
  return best && best.km <= NEAREST_ROAD_MAX_KM ? { road: best.road, how: "nearest" } : { road: null, how: "none" };
}

// The image-analysis step. Returns { severity, confidence, note }.
async function analyzeComplaintPhoto(category, image) {
  if (!image) return { note: "No photo was attached, so the automatic analysis was skipped." };
  if (category !== "pothole") return { note: "Photo received. Automatic analysis only covers potholes, so an officer will assess it." };

  const { detections, roadFound, note: found } = await analyzeImage(image.buffer);
  if (!roadFound) return { note: `${found} An officer will check it.` };
  if (detections.length === 0) return { note: "Image analysis found no pothole in the photo. An officer will check it." };
  const order = SEVERITIES; // critical first
  const worst = [...detections].sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity) || b.confidence - a.confidence)[0];
  return {
    severity: worst.severity,
    confidence: worst.confidence,
    note: `Image analysis found ${detections.length} possible pothole${detections.length === 1 ? "" : "s"}. Highest severity: ${worst.severity} (${worst.confidence}% confidence).`,
  };
}

// fields: output of complaintSchema. image: { buffer, mimeType } (already checked by the route) or null.
export async function createComplaint(user, fields, image) {
  await connectDB();

  const match = await resolveRoad(fields);
  if (match.error) return { error: match.error, status: 400, fieldErrors: { [match.field]: match.error } };

  const analysis = await analyzeComplaintPhoto(fields.category, image);
  const stored = image ? await saveUpload(image.buffer, { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[image.mimeType]) : null;

  const start = Date.now();
  const created = await Complaint.create({
    complaintId: await generateId("complaint"),
    reporter: user.id,
    category: fields.category,
    description: fields.description,
    image: stored?.url || "",
    latitude: fields.latitude,
    longitude: fields.longitude,
    roadName: fields.roadName || match.road?.name || "",
    road: match.road?._id,
    ward: match.road?.ward,
    severity: analysis.severity,
    aiConfidence: analysis.confidence,
    status: "under_review",
    timeline: [
      { status: "submitted", note: "Complaint received.", by: user.id, at: new Date(start) },
      {
        status: "ai_analysis",
        note: match.how === "nearest" ? `${analysis.note} Road matched automatically: ${match.road.name}.` : match.how === "none" ? `${analysis.note} The location is not on a mapped road, so an officer will set the road.` : analysis.note,
        at: new Date(start + 1),
      },
      { status: "under_review", note: "Waiting for an inspection officer to review it.", at: new Date(start + 2) },
    ],
  });

  // Tell the people who review complaints
  const reviewers = await User.find({ role: { $in: ["municipal_admin", "inspection_officer", "super_admin"] }, status: "active" }).select("_id").lean();
  if (reviewers.length) {
    await Notification.create(
      reviewers.map((r) => ({
        user: r._id, type: "new_complaint", title: `New complaint ${created.complaintId}`,
        message: fields.description.slice(0, 120), link: `/complaints/${created.complaintId}`,
      }))
    );
  }
  return { complaint: await getComplaint(user, created.complaintId) };
}

// ---------------------------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------------------------
// filters: output of complaintListSchema. Citizens only ever get their own complaints.
export async function listComplaints(user, filters = {}) {
  await connectDB();
  const match = {};
  if (!seesAll(user)) match.reporter = new mongoose.Types.ObjectId(user.id);
  if (filters.status) match.status = filters.status;
  if (filters.category) match.category = filters.category;
  if (filters.q) {
    const rx = { $regex: escapeRegex(filters.q), $options: "i" };
    match.$or = [{ complaintId: rx }, { roadName: rx }, { description: rx }];
  }

  const page = filters.page || 1;
  const [total, rows] = await Promise.all([
    Complaint.countDocuments(match),
    Complaint.find(match).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).populate("ward", "number").populate("reporter", "name").lean(),
  ]);

  return {
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    items: rows.map((c) => ({
      id: String(c._id), complaintId: c.complaintId, category: c.category, status: c.status, severity: c.severity || null,
      roadName: c.roadName || "", wardNumber: c.ward?.number ?? null, description: c.description,
      reporter: seesAll(user) ? c.reporter?.name || "Unknown" : null, createdAt: c.createdAt,
    })),
  };
}

// null when it does not exist OR belongs to someone else (never reveals which)
export async function getComplaint(user, complaintId) {
  await connectDB();
  const c = await populateAll(Complaint.findOne({ complaintId })).lean();
  if (!c) return null;
  if (!seesAll(user) && String(c.reporter?._id) !== user.id) return null;
  const result = serialize(c, user);
  // Staff also see the repair ticket behind the complaint, and whether one can be opened now
  if (seesAll(user) && c.pothole?._id) {
    const ticket = await Ticket.findOne({ pothole: c.pothole._id }).sort({ createdAt: -1 }).select("ticketId status").lean();
    result.ticket = ticket ? { ticketId: ticket.ticketId, status: ticket.status } : null;
    result.canOpenTicket = can(user.role, PERMISSIONS.TICKETS_CREATE) && c.pothole.status === "confirmed" && !(ticket && ticket.status !== "closed");
  }
  return result;
}

// ---------------------------------------------------------------------------------------------
// The officer's decision
// ---------------------------------------------------------------------------------------------
async function findNearbyPothole(latitude, longitude) {
  const box = 0.0006; // about 65 m: a cheap first filter before the exact distance
  const candidates = await Pothole.find({
    status: { $in: ACTIVE_POTHOLE },
    latitude: { $gte: latitude - box, $lte: latitude + box },
    longitude: { $gte: longitude - box, $lte: longitude + box },
  }).lean();
  let best = null;
  for (const p of candidates) {
    const meters = distanceKm(latitude, longitude, p.latitude, p.longitude) * 1000;
    if (meters <= DUPLICATE_RADIUS_M && (!best || meters < best.meters)) best = { pothole: p, meters };
  }
  return best;
}

// input: output of complaintReviewSchema. Returns { complaint } or { error, status, fieldErrors? }.
export async function reviewComplaint(user, complaintId, input) {
  await connectDB();
  const complaint = await Complaint.findOne({ complaintId }).lean();
  if (!complaint) return { error: "Complaint not found.", status: 404 };
  if (complaint.status !== "under_review") return { error: "This complaint was already handled.", status: 409 };

  const verifying = input.action === "verify";
  const severity = input.severity || complaint.severity;
  if (verifying && !severity) return { error: "Choose a severity.", status: 400, fieldErrors: { severity: "Choose a severity." } };

  // Claim it: only one decision can win, because the filter requires "under_review" and the change moves it on.
  const entry = { status: verifying ? "verified" : "rejected", note: input.note || (verifying ? "Verified by an inspection officer." : ""), by: user.id, at: new Date() };
  const claim = await Complaint.updateOne(
    { _id: complaint._id, status: "under_review" },
    { $set: { status: entry.status, ...(verifying ? { severity } : {}) }, $push: { timeline: entry } }
  );
  if (claim.modifiedCount !== 1) return { error: "This complaint was already handled.", status: 409 };

  let newPothole = null;
  if (verifying) {
    try {
      const near = await findNearbyPothole(complaint.latitude, complaint.longitude);
      let target;
      let note;
      if (near) {
        target = near.pothole;
        note = `Linked to the existing pothole ${target.potholeId} (about ${Math.round(near.meters)} m away) instead of creating a duplicate.`;
      } else {
        target = await Pothole.create({
          potholeId: await generateId("pothole"),
          image: complaint.image || "",
          severity,
          confidence: complaint.aiConfidence,
          latitude: complaint.latitude,
          longitude: complaint.longitude,
          road: complaint.road,
          ward: complaint.ward,
          status: "confirmed",
          source: "citizen_complaint",
          originComplaint: complaint._id,
          detectedAt: new Date(),
          reviewedBy: user.id,
          reviewedAt: new Date(),
        });
        newPothole = target;
        note = `Created pothole ${target.potholeId}. It now waits for a repair team.`;
      }
      await Complaint.updateOne({ _id: complaint._id }, { $set: { pothole: target._id }, $push: { timeline: { status: "verified", note, by: user.id, at: new Date() } } });
    } catch (error) {
      // Undo the claim so the officer can try again (an error code 11000 means another officer already created it)
      if (error?.code === 11000) return { error: "This complaint was already handled.", status: 409 };
      await Complaint.updateOne({ _id: complaint._id, status: "verified", pothole: { $exists: false } }, { $set: { status: "under_review" }, $pop: { timeline: 1 } });
      throw error;
    }
  }

  if (verifying && complaint.road) await recalculateRoadHealth(complaint.road); // a new open pothole lowers the road's health

  // Tell the citizen what happened
  await Notification.create({
    user: complaint.reporter,
    type: "complaint_update",
    title: verifying ? `Complaint ${complaintId} verified` : `Complaint ${complaintId} was not accepted`,
    message: verifying ? "An officer confirmed the problem. A repair team will be assigned." : input.note,
    link: `/complaints/${complaintId}`,
  });

  // A brand new critical pothole is urgent for the admins
  if (newPothole && newPothole.severity === "critical") {
    const admins = await User.find({ role: { $in: ["municipal_admin", "super_admin"] }, status: "active" }).select("_id").lean();
    if (admins.length) {
      await Notification.create(admins.map((a) => ({ user: a._id, type: "critical_pothole", title: `Critical pothole ${newPothole.potholeId}`, message: `From complaint ${complaintId}.`, link: `/map?pothole=${newPothole.potholeId}` })));
    }
  }

  return { complaint: await getComplaint(user, complaintId) };
}

