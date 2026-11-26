// Inspection drives and the vehicles that make them. Relative imports so plain Node scripts can use it too.
//
// A drive: planned -> in_progress -> completed   (a planned or running drive can also be cancelled).
//   * An officer plans a drive: one vehicle, an ordered list of roads, a date. The distance is the sum of the road lengths.
//   * Starting it takes the vehicle ("active"); completing or cancelling gives the vehicle back ("available").
//   * While it runs, the officer logs the distance covered and the photos taken. Road photos saved from AI Detection
//     can also be attached to the drive, which counts the potholes they found.
// Officers run their own drives; admins can run any drive.

import { connectDB } from "../lib/db.js";
import { generateId } from "../lib/ids.js";
import { can, PERMISSIONS } from "../lib/permissions.js";
import { getRoleLabel } from "../lib/roles.js";
import { Inspection, Pothole, Road, User, Vehicle } from "../models/index.js";

export const PAGE_SIZE = 15;
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const round1 = (n) => Math.round(n * 10) / 10;
const pct = (d) => (d.totalKm > 0 ? Math.min(100, Math.round((d.coveredKm / d.totalKm) * 100)) : 0);
const isAdmin = (user) => user.role === "super_admin" || user.role === "municipal_admin";

// May this person run (start, log, complete, cancel) this drive?
const ownsDrive = (user, drive) => can(user.role, PERMISSIONS.INSPECTIONS_MANAGE) && (isAdmin(user) || String(drive.officer?._id || drive.officer) === user.id);

function actorName(by, viewer) {
  if (!by) return "System";
  if (String(by._id || by) === viewer.id) return "You";
  return by.name ? `${by.name} (${getRoleLabel(by.role)})` : "Staff";
}

function card(d) {
  return {
    id: String(d._id),
    inspectionId: d.inspectionId,
    routeName: d.routeName,
    status: d.status,
    vehicle: d.vehicle?.vehicleId || "",
    officer: d.officer?.name || "",
    totalKm: d.totalKm,
    coveredKm: d.coveredKm,
    progress: pct(d),
    imagesCaptured: d.imagesCaptured,
    potholesFound: d.potholesFound,
    scheduledFor: d.scheduledFor || null,
    startedAt: d.startedAt || null,
    completedAt: d.completedAt || null,
    lastSyncAt: d.lastSyncAt || null,
  };
}

const populateCard = (q) => q.populate("vehicle", "vehicleId").populate("officer", "name");

// ---------------------------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------------------------
export async function listInspections(user, filters = {}) {
  await connectDB();
  const and = [];
  if (filters.status) and.push({ status: filters.status });
  if (filters.q) {
    const rx = { $regex: escapeRegex(filters.q), $options: "i" };
    and.push({ $or: [{ inspectionId: rx }, { routeName: rx }] });
  }
  const match = and.length ? { $and: and } : {};
  const page = filters.page || 1;
  const [total, rows] = await Promise.all([
    Inspection.countDocuments(match),
    populateCard(Inspection.find(match).sort({ scheduledFor: -1, createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE)).lean(),
  ]);
  return { total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), items: rows.map(card) };
}

function abilities(d, user) {
  const own = ownsDrive(user, d);
  return {
    start: own && d.status === "planned",
    progress: own && d.status === "in_progress",
    complete: own && d.status === "in_progress",
    cancel: own && ["planned", "in_progress"].includes(d.status),
    attachPhotos: own && d.status === "in_progress",
  };
}

export async function getInspection(user, inspectionId) {
  await connectDB();
  const d = await Inspection.findOne({ inspectionId })
    .populate("vehicle", "vehicleId registrationNumber status")
    .populate("officer", "name")
    .populate("roads", "name lengthKm ward")
    .populate("timeline.by", "name role")
    .lean();
  if (!d) return null;
  const potholes = await Pothole.find({ inspection: d._id }).sort({ detectedAt: -1 }).limit(50).populate("road", "name").lean();
  const foundTotal = await Pothole.countDocuments({ inspection: d._id });
  return {
    ...card(d),
    registrationNumber: d.vehicle?.registrationNumber || "",
    roads: (d.roads || []).map((r) => ({ name: r.name, lengthKm: r.lengthKm })),
    timeline: (d.timeline || []).map((e) => ({ status: e.status, note: e.note, at: e.at, by: actorName(e.by, user) })),
    found: potholes.map((p) => ({ potholeId: p.potholeId, severity: p.severity, status: p.status, road: p.road?.name || "" })),
    foundTotal,
    can: abilities(d, user),
  };
}

// What the planning form needs: vehicles that can be booked, roads, and (admins only) who the officer is.
export async function getPlanningOptions(user) {
  await connectDB();
  const [vehicles, roads, officers] = await Promise.all([
    Vehicle.find({ status: { $in: ["available", "active"] } }).sort({ vehicleId: 1 }).lean(),
    Road.find().sort({ name: 1 }).lean(),
    isAdmin(user) ? User.find({ role: "inspection_officer", status: "active" }).sort({ name: 1 }).select("name").lean() : [],
  ]);
  return {
    vehicles: vehicles.map((v) => ({ id: v.vehicleId, label: `${v.vehicleId} · ${v.registrationNumber}`, status: v.status })),
    roads: roads.map((r) => ({ id: String(r._id), name: r.name, lengthKm: r.lengthKm })),
    officers: officers.map((o) => ({ id: String(o._id), name: o.name })),
  };
}

// The running drives this person may attach AI-detection photos to (for the Save form).
export async function getAttachableDrives(user) {
  await connectDB();
  const match = { status: "in_progress", ...(isAdmin(user) ? {} : { officer: user.id }) };
  const rows = await Inspection.find(match).sort({ startedAt: -1 }).select("inspectionId routeName").lean();
  return rows.map((d) => ({ inspectionId: d.inspectionId, routeName: d.routeName }));
}

// For the detection service: the drive a saved scan will be counted for. { drive } or { error, status }.
export async function findAttachableDrive(user, inspectionId) {
  await connectDB();
  const drive = await Inspection.findOne({ inspectionId }).lean();
  if (!drive) return { error: "That inspection drive does not exist.", status: 400 };
  if (!ownsDrive(user, drive)) return { error: "You can only attach photos to your own inspection drives.", status: 403 };
  if (drive.status !== "in_progress") return { error: "That inspection drive is not running.", status: 409 };
  return { drive };
}

// ---------------------------------------------------------------------------------------------
// Planning
// ---------------------------------------------------------------------------------------------
export async function createInspection(user, { vehicleId, roadIds, scheduledFor, officerId }) {
  await connectDB();
  if (officerId && !isAdmin(user) && officerId !== user.id) return { error: "You can only plan drives for yourself.", status: 403 };

  const when = new Date(scheduledFor);
  const startOfToday = new Date(); startOfToday.setUTCHours(0, 0, 0, 0);
  if (when < startOfToday) return { error: "Choose today or a later date.", status: 400, fieldErrors: { scheduledFor: "Choose today or a later date" } };

  const vehicle = await Vehicle.findOne({ vehicleId }).lean();
  if (!vehicle) return { error: "That vehicle does not exist.", status: 400, fieldErrors: { vehicleId: "That vehicle does not exist" } };
  if (!["available", "active"].includes(vehicle.status)) {
    return { error: `${vehicle.vehicleId} is ${vehicle.status}, so it cannot be booked.`, status: 409, fieldErrors: { vehicleId: `This vehicle is ${vehicle.status}` } };
  }

  let officer = user.id;
  if (officerId) {
    const found = await User.findOne({ _id: officerId, role: "inspection_officer", status: "active" }).select("_id").lean();
    if (!found) return { error: "Choose an active inspection officer.", status: 400, fieldErrors: { officerId: "Choose an active inspection officer" } };
    officer = officerId;
  } else if (user.role !== "inspection_officer") {
    return { error: "Choose the officer who will run this drive.", status: 400, fieldErrors: { officerId: "Choose the officer" } };
  }

  const found = await Road.find({ _id: { $in: roadIds } }).lean();
  if (found.length !== roadIds.length) return { error: "One of the chosen roads does not exist.", status: 400, fieldErrors: { roadIds: "One of the chosen roads does not exist" } };
  const ordered = roadIds.map((id) => found.find((r) => String(r._id) === id));

  const drive = await Inspection.create({
    inspectionId: await generateId("inspection"),
    vehicle: vehicle._id,
    officer,
    roads: ordered.map((r) => r._id),
    routeName: ordered.map((r) => r.name).join(" → "),
    totalKm: round1(ordered.reduce((sum, r) => sum + (r.lengthKm || 0), 0)),
    status: "planned",
    scheduledFor: when,
    timeline: [{ status: "planned", note: "Drive planned.", by: user.id, at: new Date() }],
  });
  return { inspection: { inspectionId: drive.inspectionId } };
}

// ---------------------------------------------------------------------------------------------
// Running a drive
// ---------------------------------------------------------------------------------------------
const MOVES = { start: [["planned"], "in_progress"], complete: [["in_progress"], "completed"] };

export async function applyInspectionAction(user, inspectionId, input) {
  await connectDB();
  const drive = await Inspection.findOne({ inspectionId }).lean();
  if (!drive) return { error: "Inspection not found.", status: 404 };
  if (!ownsDrive(user, drive)) return { error: "You can only run your own inspection drives.", status: 403 };

  const { action } = input;
  const now = new Date();

  // ----- log progress: numbers can only go up -----
  if (action === "progress") {
    if (drive.status !== "in_progress") return { error: "Progress can only be logged while the drive is running.", status: 409 };
    const set = { lastSyncAt: now };
    const fieldErrors = {};
    if (input.coveredKm !== undefined) {
      if (input.coveredKm > drive.totalKm) fieldErrors.coveredKm = `The route is only ${drive.totalKm} km long`;
      else if (input.coveredKm < drive.coveredKm) fieldErrors.coveredKm = `Already ${drive.coveredKm} km covered. It cannot go down`;
      else set.coveredKm = round1(input.coveredKm);
    }
    if (input.imagesCaptured !== undefined) {
      if (input.imagesCaptured < drive.imagesCaptured) fieldErrors.imagesCaptured = `Already ${drive.imagesCaptured} photos. It cannot go down`;
      else set.imagesCaptured = input.imagesCaptured;
    }
    if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", status: 400, fieldErrors };
    const result = await Inspection.updateOne({ _id: drive._id, status: "in_progress" }, { $set: set });
    if (result.modifiedCount !== 1) return { error: "The drive was just changed by someone else. Reload to see the latest.", status: 409 };
    return { inspection: await getInspection(user, inspectionId) };
  }

  // ----- cancel -----
  if (action === "cancel") {
    if (!["planned", "in_progress"].includes(drive.status)) return { error: `This drive is already ${drive.status.replace("_", " ")}.`, status: 409 };
    const result = await Inspection.updateOne(
      { _id: drive._id, status: drive.status },
      { $set: { status: "cancelled" }, $push: { timeline: { status: "cancelled", note: input.note, by: user.id, at: now } } }
    );
    if (result.modifiedCount !== 1) return { error: "The drive was just changed by someone else. Reload to see the latest.", status: 409 };
    if (drive.status === "in_progress") await Vehicle.updateOne({ _id: drive.vehicle, status: "active" }, { $set: { status: "available", currentRoute: "" } });
    return { inspection: await getInspection(user, inspectionId) };
  }

  const [from, to] = MOVES[action];
  if (!from.includes(drive.status)) return { error: `This drive is ${drive.status.replace("_", " ")}, so it cannot be changed that way.`, status: 409 };

  if (action === "start") {
    // Take the vehicle first: it must be free. The filter makes this safe if two drives try to start with the same vehicle.
    const claim = await Vehicle.updateOne({ _id: drive.vehicle, status: "available" }, { $set: { status: "active", currentRoute: drive.routeName } });
    if (claim.modifiedCount !== 1) return { error: "The vehicle is not available right now (it is on another drive, in maintenance or offline).", status: 409 };
    const result = await Inspection.updateOne(
      { _id: drive._id, status: "planned" },
      { $set: { status: "in_progress", startedAt: now, lastSyncAt: now }, $push: { timeline: { status: "in_progress", note: input.note || "Drive started.", by: user.id, at: now } } }
    );
    if (result.modifiedCount !== 1) {
      await Vehicle.updateOne({ _id: drive.vehicle, status: "active", currentRoute: drive.routeName }, { $set: { status: "available", currentRoute: "" } }); // undo
      return { error: "The drive was just changed by someone else. Reload to see the latest.", status: 409 };
    }
    return { inspection: await getInspection(user, inspectionId) };
  }

  // complete
  const set = { status: to, completedAt: now, lastSyncAt: now };
  if (input.coveredKm !== undefined && input.coveredKm >= drive.coveredKm && input.coveredKm <= drive.totalKm) set.coveredKm = round1(input.coveredKm);
  if (input.imagesCaptured !== undefined && input.imagesCaptured >= drive.imagesCaptured) set.imagesCaptured = input.imagesCaptured;
  const result = await Inspection.updateOne(
    { _id: drive._id, status: "in_progress" },
    { $set: set, $push: { timeline: { status: "completed", note: input.note || "Drive completed.", by: user.id, at: now } } }
  );
  if (result.modifiedCount !== 1) return { error: "The drive was just changed by someone else. Reload to see the latest.", status: 409 };
  await Vehicle.updateOne({ _id: drive.vehicle }, { $set: { status: "available", currentRoute: "", lastInspectionAt: now } });
  return { inspection: await getInspection(user, inspectionId) };
}

// ---------------------------------------------------------------------------------------------
// Vehicles
// ---------------------------------------------------------------------------------------------
export async function listVehicles() {
  await connectDB();
  const [vehicles, running, officers] = await Promise.all([
    Vehicle.find().sort({ vehicleId: 1 }).populate("assignedOfficer", "name").lean(),
    Inspection.find({ status: "in_progress" }).select("vehicle inspectionId").lean(),
    User.find({ role: "inspection_officer", status: "active" }).sort({ name: 1 }).select("name").lean(),
  ]);
  const drives = await Inspection.aggregate([{ $group: { _id: "$vehicle", count: { $sum: 1 } } }]);
  const countBy = Object.fromEntries(drives.map((d) => [String(d._id), d.count]));
  const runningBy = Object.fromEntries(running.map((d) => [String(d.vehicle), d.inspectionId]));
  return {
    vehicles: vehicles.map((v) => ({
      id: String(v._id),
      vehicleId: v.vehicleId,
      registrationNumber: v.registrationNumber,
      status: v.status,
      currentRoute: v.currentRoute || "",
      officer: v.assignedOfficer?.name || "",
      officerId: v.assignedOfficer ? String(v.assignedOfficer._id) : "",
      lastInspectionAt: v.lastInspectionAt || null,
      runningDrive: runningBy[String(v._id)] || "",
      driveCount: countBy[String(v._id)] || 0,
    })),
    officers: officers.map((o) => ({ id: String(o._id), name: o.name })),
  };
}

async function checkOfficer(id) {
  if (!id || id === "none") return null;
  const officer = await User.findOne({ _id: id, role: "inspection_officer", status: "active" }).select("_id").lean();
  return officer ? null : { error: "Choose an active inspection officer.", status: 400, fieldErrors: { assignedOfficerId: "Choose an active inspection officer" } };
}

export async function createVehicle(user, { registrationNumber, status, assignedOfficerId }) {
  await connectDB();
  const bad = await checkOfficer(assignedOfficerId);
  if (bad) return bad;
  if (await Vehicle.exists({ registrationNumber })) return { error: "A vehicle with this registration number already exists.", status: 409, fieldErrors: { registrationNumber: "Already registered" } };

  // Next free number: RV-106 after RV-105. The unique index catches two admins adding at the same moment.
  for (let attempt = 0; attempt < 3; attempt++) {
    const last = await Vehicle.find().select("vehicleId").lean();
    const next = Math.max(100, ...last.map((v) => Number(String(v.vehicleId).replace(/\D/g, "")) || 0)) + 1 + attempt;
    try {
      const vehicle = await Vehicle.create({ vehicleId: `RV-${next}`, registrationNumber, status, assignedOfficer: assignedOfficerId || undefined });
      return { vehicle: { vehicleId: vehicle.vehicleId } };
    } catch (err) {
      if (err?.code !== 11000) throw err;
      if (await Vehicle.exists({ registrationNumber })) return { error: "A vehicle with this registration number already exists.", status: 409, fieldErrors: { registrationNumber: "Already registered" } };
    }
  }
  return { error: "Could not create the vehicle. Please try again.", status: 409 };
}

export async function updateVehicle(user, vehicleId, input) {
  await connectDB();
  const vehicle = await Vehicle.findOne({ vehicleId }).lean();
  if (!vehicle) return { error: "Vehicle not found.", status: 404 };

  if (input.status !== undefined && input.status !== vehicle.status) {
    if (vehicle.status === "active") return { error: "This vehicle is on a running drive. Complete or cancel the drive first.", status: 409, fieldErrors: { status: "On a running drive" } };
  }
  const bad = await checkOfficer(input.assignedOfficerId);
  if (bad) return bad;

  const set = {};
  const unset = {};
  if (input.registrationNumber !== undefined && input.registrationNumber !== vehicle.registrationNumber) {
    if (await Vehicle.exists({ registrationNumber: input.registrationNumber, _id: { $ne: vehicle._id } })) {
      return { error: "A vehicle with this registration number already exists.", status: 409, fieldErrors: { registrationNumber: "Already registered" } };
    }
    set.registrationNumber = input.registrationNumber;
  }
  if (input.status !== undefined) {
    set.status = input.status;
    if (input.status !== "available") set.currentRoute = "";
  }
  if (input.assignedOfficerId === "none") unset.assignedOfficer = "";
  else if (input.assignedOfficerId) set.assignedOfficer = input.assignedOfficerId;

  const update = {};
  if (Object.keys(set).length) update.$set = set;
  if (Object.keys(unset).length) update.$unset = unset;
  if (!Object.keys(update).length) return { vehicle: { vehicleId } };
  try {
    await Vehicle.updateOne({ _id: vehicle._id }, update);
  } catch (err) {
    if (err?.code === 11000) return { error: "A vehicle with this registration number already exists.", status: 409, fieldErrors: { registrationNumber: "Already registered" } };
    throw err;
  }
  return { vehicle: { vehicleId } };
}
