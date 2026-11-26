// npm run seed
//
// Fills the database with DEMO data so every screen has something real to show.
// Every record it creates has isDemo: true, so demo data is always easy to tell apart.
//
// Safe to run again and again: it removes the previous demo records first and rebuilds them.
// It never touches records that real users created (isDemo is not true).
//
// The data is made through the Mongoose models, so it passes the same validation as
// anything the app will save later. Random-looking values come from a seeded generator,
// so every run builds the same story.

import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../lib/db.js";
import { ACTIVE_POTHOLE_STATUSES, ROAD_HEALTH_PENALTY, SEVERITY_LABELS, TICKET_DUE_DAYS } from "../lib/constants.js";
import { DEMO_PASSWORD, demoAccounts } from "../lib/demoAccounts.mjs";
import { generateId } from "../lib/ids.js";
import {
  Complaint, Counter, Inspection, Notification, Pothole, Road, Team, Ticket, User, Vehicle, Ward,
} from "../models/index.js";

if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
  console.error("Refusing to seed demo data when NODE_ENV=production. Use --force if you really mean it.");
  process.exit(1);
}

// ---------- helpers ----------
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20240607);
const between = (min, max) => min + rand() * (max - min);
const pick = (list) => list[Math.floor(rand() * list.length)];
const round = (n, digits = 1) => Math.round(n * 10 ** digits) / 10 ** digits;
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const now = new Date();
const daysAgo = (days) => new Date(now.getTime() - days * DAY);
// "date plus N hours", but never in the future
const after = (date, hours) => new Date(Math.min(date.getTime() + hours * HOUR, now.getTime()));

await connectDB();

// ---------- 0. Safety check: ids come from counters, so real records could clash ----------
for (const [Model, name] of [[Pothole, "potholes"], [Complaint, "complaints"], [Ticket, "tickets"], [Inspection, "inspections"]]) {
  if (await Model.exists({ isDemo: { $ne: true } })) {
    console.error(`The database already holds real ${name}. Seeding would reuse their ids, so it stopped.`);
    await mongoose.disconnect();
    process.exit(1);
  }
}

// ---------- 1. Clear the old demo records (users are upserted instead, below) ----------
for (const Model of [Notification, Ticket, Complaint, Pothole, Inspection, Vehicle, Team, Road, Ward]) {
  await Model.deleteMany({ isDemo: true });
}
await Counter.deleteMany({ key: { $in: ["pothole", "complaint", "ticket", "inspection"] } }); // not "scan": real uploads may exist

// ---------- 2. Users ----------
const extraPeople = [
  { name: "Meera Kapoor (Demo)", email: "admin2@roadguard.ai", role: "municipal_admin" },
  { name: "Ravinder Sandhu (Demo)", email: "officer2@roadguard.ai", role: "inspection_officer" },
  ...["Gurpreet Singh", "Balwinder Singh", "Sukhdev Raj", "Manjit Lal", "Davinder Kumar", "Jaswant Singh", "Pawan Kumar"].map(
    (name, i) => ({ name: `${name} (Demo)`, email: `worker${i + 2}@roadguard.ai`, role: "field_worker" })
  ),
  ...["Anita Sharma", "Rohit Verma", "Simran Kaur"].map((name, i) => ({
    name: `${name} (Demo)`, email: `citizen${i + 2}@roadguard.ai`, role: "citizen",
  })),
];

// One hash is reused: every demo account has the same public password.
const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
const users = {};
for (const person of [...demoAccounts, ...extraPeople]) {
  await User.updateOne(
    { email: person.email },
    { $set: { name: person.name, role: person.role, status: "active", isDemo: true, passwordHash } },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  users[person.email] = await User.findOne({ email: person.email });
}
const byRole = (role) => Object.values(users).filter((user) => user.role === role);
const [admin] = byRole("municipal_admin");
const officers = byRole("inspection_officer");
const workers = ["worker@roadguard.ai", ...Array.from({ length: 7 }, (_, i) => `worker${i + 2}@roadguard.ai`)].map((e) => users[e]);
const citizens = ["citizen@roadguard.ai", "citizen2@roadguard.ai", "citizen3@roadguard.ai", "citizen4@roadguard.ai"].map((e) => users[e]);

// ---------- 3. Wards and roads (coordinates are around Jalandhar, Punjab) ----------
const wardNames = ["Model Town", "Civil Lines", "Adarsh Nagar", "Basti Nau", "Guru Teg Bahadur Nagar", "Rama Mandi", "Ladowali", "Nakodar Chowk"];
const wards = await Ward.create(wardNames.map((name, i) => ({ number: i + 1, name, isDemo: true })));
const wardByNumber = Object.fromEntries(wards.map((ward) => [ward.number, ward]));

const roadRows = [
  ["Jalandhar Road", 8, "arterial", 6.2, 31.326, 75.5762],
  ["GT Road", 3, "arterial", 9.5, 31.335, 75.59],
  ["Nakodar Road", 7, "arterial", 7.1, 31.3405, 75.5551],
  ["Kapurthala Road", 2, "arterial", 6.8, 31.348, 75.581],
  ["Rama Mandi Bypass", 6, "arterial", 5.5, 31.2985, 75.6023],
  ["Model Town Road", 1, "collector", 3.4, 31.319, 75.572],
  ["Civil Lines Main Road", 2, "collector", 2.9, 31.333, 75.579],
  ["Adarsh Nagar Link Road", 3, "collector", 2.2, 31.3125, 75.5855],
  ["Ladowali Road", 7, "collector", 4.0, 31.3265, 75.5605],
  ["Basti Nau Road", 4, "local", 1.8, 31.3085, 75.5635],
  ["GTB Nagar Main Road", 5, "local", 1.6, 31.3215, 75.6012],
  ["Mission Compound Road", 2, "local", 1.1, 31.3395, 75.5875],
];
const roads = await Road.create(
  roadRows.map(([name, wardNumber, roadType, lengthKm, latitude, longitude]) => ({
    name, ward: wardByNumber[wardNumber]._id, roadType, lengthKm, latitude, longitude, isDemo: true,
  }))
);
const roadByName = Object.fromEntries(roads.map((road) => [road.name, road]));

// ---------- 4. Teams and vehicles ----------
const teamNames = ["Repair Crew Alpha", "Repair Crew Bravo", "Repair Crew Charlie", "Repair Crew Delta", "Repair Crew Echo"];
const teams = await Team.create(
  teamNames.map((name, i) => ({
    name,
    leader: workers[i]._id,
    members: [workers[i]._id, ...(workers[i + 5] ? [workers[i + 5]._id] : [])],
    isDemo: true,
  }))
);

const vehicleRows = [
  ["RV-101", "PB08 DM 1101", officers[0], "active", "Jalandhar Road → GT Road"],
  ["RV-102", "PB08 DM 1102", officers[1], "active", "Nakodar Road → Ladowali Road"],
  ["RV-103", "PB08 DM 1103", officers[0], "available", ""],
  ["RV-104", "PB08 DM 1104", officers[1], "maintenance", ""],
  ["RV-105", "PB08 DM 1105", undefined, "offline", ""],
];
const vehicles = await Vehicle.create(
  vehicleRows.map(([vehicleId, registrationNumber, officer, status, currentRoute]) => ({
    vehicleId, registrationNumber, assignedOfficer: officer?._id, status, currentRoute, isDemo: true,
  }))
);

// ---------- 5. Inspections ----------
const roadKm = (...names) => round(names.reduce((sum, name) => sum + roadByName[name].lengthKm, 0));
const inspectionRows = [
  // [vehicle, officer, route, roads, status, startedDaysAgo, hoursLong, progress]
  [0, 0, "Jalandhar Road → GT Road", ["Jalandhar Road", "GT Road"], "in_progress", 3 / 24, null, 0.6],
  [1, 1, "Nakodar Road → Ladowali Road", ["Nakodar Road", "Ladowali Road"], "in_progress", 4 / 24, null, 0.4],
  [0, 0, "Kapurthala Road", ["Kapurthala Road"], "completed", 5, 3.5, 1],
  [1, 1, "Rama Mandi Bypass", ["Rama Mandi Bypass"], "completed", 12, 3, 1],
  [2, 0, "Civil Lines Main Road → Model Town Road", ["Civil Lines Main Road", "Model Town Road"], "planned", -1, null, 0],
];
const inspections = [];
for (const [v, o, routeName, roadNames, status, startDays, hoursLong, progress] of inspectionRows) {
  const totalKm = roadKm(...roadNames);
  const coveredKm = round(totalKm * progress);
  const startedAt = status === "planned" ? undefined : daysAgo(startDays);
  inspections.push(
    await Inspection.create({
      inspectionId: await generateId("inspection"),
      vehicle: vehicles[v]._id,
      officer: officers[o]._id,
      routeName, totalKm, coveredKm,
      roads: roadNames.map((name) => roadByName[name]._id),
      timeline: [
        { status: "planned", note: "Drive planned.", by: officers[o]._id, at: status === "planned" ? daysAgo(0.2) : new Date((startedAt?.getTime() ?? Date.now()) - 12 * 3600e3) },
        ...(startedAt ? [{ status: "in_progress", note: "Drive started.", by: officers[o]._id, at: startedAt }] : []),
        ...(status === "completed" ? [{ status: "completed", note: "Drive completed.", by: officers[o]._id, at: after(startedAt, hoursLong) }] : []),
      ],
      imagesCaptured: Math.round(coveredKm * 38),
      status,
      scheduledFor: status === "planned" ? daysAgo(-1) : startedAt,
      startedAt,
      completedAt: status === "completed" ? after(startedAt, hoursLong) : undefined,
      lastSyncAt: status === "in_progress" ? new Date(now.getTime() - 4 * 60e3) : status === "completed" ? after(startedAt, hoursLong) : undefined,
      isDemo: true,
    })
  );
}

// ---------- 6. The plan: which potholes exist and how far each one has got ----------
// One row per pothole. "ticket" is the repair ticket status (none = no ticket yet).
// "complaint" is the status of the citizen complaint behind the pothole (none = found by AI).
const plan = [];
const add = (count, pothole, ticket, complaints = []) => {
  for (let i = 0; i < count; i++) plan.push({ pothole, ticket, complaint: complaints[i] || null });
};
add(5, "confirmed", "open", ["verified", "verified", "verified"]);
add(6, "detected", null);
add(1, "rejected", null);
add(6, "assigned", "assigned", ["assigned", "assigned", "assigned"]);
add(5, "in_progress", "in_progress", ["in_progress", "in_progress", "in_progress"]);
add(2, "in_progress", "on_hold");
add(4, "repaired", "resolved", ["resolved", "resolved", "resolved", "resolved"]);
add(7, "repaired", "closed", ["closed", "closed", "closed", "closed", "closed"]);

// 36 potholes: 4 critical, 9 high, 14 medium, 9 low - shuffled, but the first one is critical
const severities = shuffle([...Array(4).fill("critical"), ...Array(9).fill("high"), ...Array(14).fill("medium"), ...Array(9).fill("low")]);
const firstCritical = severities.indexOf("critical");
[severities[0], severities[firstCritical]] = [severities[firstCritical], severities[0]];

const ageRange = { confirmed: [1, 6], detected: [0.3, 6], rejected: [5, 40], assigned: [1, 8], in_progress: [2, 10], repaired: [20, 170] };
const sizeRange = { critical: [1.4, 2.2, 0.9, 1.5], high: [0.9, 1.4, 0.6, 1.0], medium: [0.5, 0.9, 0.35, 0.65], low: [0.2, 0.5, 0.15, 0.4] };

plan.forEach((item, index) => {
  item.severity = severities[index];
  item.source = item.complaint ? "citizen_complaint" : "ai_detection";
  item.road = pick(roads);
  const [min, max] = ageRange[item.pothole];
  item.detectedAt = daysAgo(between(min, max));
  item.latitude = round(item.road.latitude + between(-0.0035, 0.0035), 5);
  item.longitude = round(item.road.longitude + between(-0.0035, 0.0035), 5);
  const [l0, l1, w0, w1] = sizeRange[item.severity];
  item.sizeLengthM = round(between(l0, l1), 1);
  item.sizeWidthM = round(between(w0, w1), 1);
  item.confidence = round(between(item.severity === "critical" ? 90 : 78, 98.5), 1);
});

// The example from the project brief: a critical pothole on Jalandhar Road, Ward 08, awaiting assignment.
Object.assign(plan[0], { road: roadByName["Jalandhar Road"], latitude: 31.326, longitude: 75.5762, sizeLengthM: 1.8, sizeWidthM: 1.2, confidence: 96.4 });

// Potholes found while an inspection vehicle was driving: their time must fall inside that drive.
const linkToInspection = (inspectionIndex, pothole, count) => {
  const drive = inspections[inspectionIndex];
  const candidates = plan.filter((item) => item.pothole === pothole && !item.complaint && item.inspection === undefined).slice(0, count);
  for (const item of candidates) {
    item.inspection = drive;
    item.detectedAt = after(drive.startedAt, between(0.2, drive.status === "completed" ? 3 : 2.8));
  }
};
linkToInspection(0, "detected", 3);
linkToInspection(1, "detected", 2);
linkToInspection(2, "confirmed", 2);
linkToInspection(2, "detected", 1);
linkToInspection(3, "assigned", 3);
linkToInspection(3, "in_progress", 2);

// ---------- 7. Work out every timestamp of each pothole's story ----------
let teamTurn = 0; // teams take turns, so every team has jobs in several wards
const holdReasons = ["Waiting for hot-mix asphalt delivery.", "Paused because of rain. Will resume when the surface is dry."];
let holdIndex = 0;

for (const item of plan) {
  item.ward = wardByNumber[roadRows.find(([name]) => name === item.road.name)[1]];
  item.detectedBy = item.source === "ai_detection" ? pick(officers) : undefined;
  if (item.pothole === "detected") continue;

  item.reviewedBy = pick(officers);
  item.reviewedAt = after(item.detectedAt, between(2, 30));
  if (item.pothole === "rejected") continue;

  const t = { open: item.reviewedAt };
  const status = item.ticket;
  if (status !== "open") t.assigned = after(t.open, between(1, 12));
  if (["in_progress", "on_hold", "resolved", "closed"].includes(status)) t.in_progress = after(t.assigned, between(2, 24));
  if (status === "on_hold") t.on_hold = after(t.in_progress, between(4, 30));
  if (["resolved", "closed"].includes(status)) t.resolved = after(t.in_progress, between(4, 48));
  if (status === "closed") t.closed = after(t.resolved, between(2, 24));
  item.times = t;

  const priority = item.severity;
  item.dueDate = new Date(t.open.getTime() + TICKET_DUE_DAYS[priority] * DAY);
  if (status !== "open") {
    item.team = teams[teamTurn++ % teams.length];
    const memberIds = item.team.members.map(String);
    // The team leader does most of the jobs, so the demo "worker@" account always has work to show
    const memberId = rand() < 0.6 ? String(item.team.leader) : memberIds[Math.floor(rand() * memberIds.length)];
    item.worker = workers.find((worker) => String(worker._id) === memberId);
  }
  if (status === "on_hold") item.holdReason = holdReasons[holdIndex++ % holdReasons.length];
  if (["resolved", "closed"].includes(status)) {
    const [lo, hi] = { critical: [18000, 45000], high: [8000, 18000], medium: [3000, 8000], low: [1200, 3000] }[item.severity];
    item.repairCost = Math.round(between(lo, hi) / 50) * 50;
  }
}

// ---------- 8. Create the potholes (oldest first, so ids grow with time) ----------
plan.sort((a, b) => a.detectedAt - b.detectedAt);
for (const item of plan) {
  item._id = new mongoose.Types.ObjectId();
  const created = await Pothole.create({
    _id: item._id,
    potholeId: await generateId("pothole"),
    severity: item.severity,
    confidence: item.confidence,
    sizeLengthM: item.sizeLengthM,
    sizeWidthM: item.sizeWidthM,
    latitude: item.latitude,
    longitude: item.longitude,
    road: item.road._id,
    ward: item.ward._id,
    status: item.pothole,
    source: item.source,
    inspection: item.inspection?._id,
    detectedBy: item.detectedBy?._id,
    detectedAt: item.detectedAt,
    reviewedBy: item.reviewedBy?._id,
    reviewedAt: item.reviewedAt,
    createdAt: item.detectedAt,
    isDemo: true,
  });
  item.potholeId = created.potholeId;
}

// ---------- 9. Complaints ----------
const texts = {
  pothole: ["Large pothole on {road}, two-wheelers are swerving to avoid it.", "Deep pothole on {road} near the bus stop. It gets worse after every rain.", "Pothole in the middle of {road}. A scooter fell here yesterday evening."],
  cracked_road: ["Long cracks across the surface of {road}. Pieces of tar are coming off."],
  waterlogging: ["Water stays on {road} for hours after rain. The drain next to it is blocked."],
  broken_street: ["The road edge on {road} has broken away and is unsafe for walking."],
  open_manhole: ["A manhole cover is missing on {road}. It is dangerous at night."],
  damaged_divider: ["The divider on {road} is broken and partly lying on the road."],
  other: ["Loose gravel and sand all over {road}. Vehicles are skidding."],
};
const describe = (category, roadName) => pick(texts[category]).replace("{road}", roadName);

const complaintPlan = [];
for (const item of plan.filter((p) => p.complaint)) {
  complaintPlan.push({
    status: item.complaint, linked: item, category: "pothole", road: item.road, ward: item.ward,
    createdAt: new Date(item.detectedAt.getTime() - 30 * 60e3), latitude: item.latitude, longitude: item.longitude,
  });
}
// 10 complaints that have not become a pothole record (yet, or ever)
const loose = [
  ["submitted", "pothole", between(0.02, 0.6)], ["submitted", "cracked_road", between(0.02, 0.6)], ["submitted", "waterlogging", between(0.02, 0.6)],
  ["ai_analysis", "pothole", between(0.02, 0.3)], ["ai_analysis", "open_manhole", between(0.02, 0.3)],
  ["under_review", "cracked_road", between(1, 4)], ["under_review", "broken_street", between(1, 4)], ["under_review", "waterlogging", between(1, 4)],
  ["rejected", "damaged_divider", between(5, 30)], ["rejected", "other", between(5, 30)],
];
for (const [status, category, age] of loose) {
  const road = pick(roads);
  complaintPlan.push({
    status, category, road, ward: wardByNumber[roadRows.find(([name]) => name === road.name)[1]],
    createdAt: daysAgo(age), latitude: round(road.latitude + between(-0.003, 0.003), 5), longitude: round(road.longitude + between(-0.003, 0.003), 5),
  });
}
complaintPlan.sort((a, b) => a.createdAt - b.createdAt);

const flow = ["submitted", "ai_analysis", "under_review", "verified", "assigned", "in_progress", "resolved", "closed"];
const stepNotes = {
  submitted: "Complaint received from the citizen.",
  ai_analysis: "Photo and location sent for AI analysis.",
  under_review: "Waiting for an inspection officer to review.",
  verified: "Officer verified the report. A repair ticket was opened.",
  assigned: "Repair team assigned.",
  in_progress: "Repair work started.",
  resolved: "Repair finished by the crew.",
  closed: "Repair checked by an officer. Complaint closed.",
  rejected: "Not accepted: duplicate of an existing report or outside municipal roads.",
};

const complaintDocs = [];
for (const [index, c] of complaintPlan.entries()) {
  const stages = c.status === "rejected" ? ["submitted", "ai_analysis", "under_review", "rejected"] : flow.slice(0, flow.indexOf(c.status) + 1);
  const ticketTimes = c.linked?.times;
  const timeFor = {
    submitted: c.createdAt,
    ai_analysis: after(c.createdAt, 0.05),
    under_review: after(c.createdAt, 1),
    verified: c.linked?.reviewedAt,
    assigned: ticketTimes?.assigned,
    in_progress: ticketTimes?.in_progress,
    resolved: ticketTimes?.resolved,
    closed: ticketTimes?.closed,
    rejected: after(c.createdAt, 26),
  };
  const timeline = stages.map((status) => ({
    status,
    note: stepNotes[status],
    at: timeFor[status] || after(c.createdAt, 2),
    // The AI step has no person behind it; review steps are done by an officer
    by: ["under_review", "verified", "rejected", "closed"].includes(status) ? officers[index % officers.length]._id : undefined,
  }));
  timeline[0].by = citizens[index % citizens.length]._id;

  const severity = c.linked?.severity || (["submitted", "ai_analysis"].includes(c.status) ? undefined : pick(["low", "medium", "medium", "high"]));
  complaintDocs.push({
    _id: new mongoose.Types.ObjectId(),
    reporter: timeline[0].by,
    category: c.category,
    description: describe(c.category, c.road.name),
    latitude: c.latitude, longitude: c.longitude,
    roadName: c.road.name, road: c.road._id, ward: c.ward._id,
    severity,
    aiConfidence: severity ? (c.linked?.confidence ?? round(between(70, 94), 1)) : undefined,
    status: c.status,
    timeline,
    pothole: c.linked?._id,
    assignedTeam: c.linked?.team?._id,
    createdAt: c.createdAt,
    isDemo: true,
  });
  if (c.linked) c.linked.complaintDoc = complaintDocs.at(-1);
}
for (const doc of complaintDocs) {
  doc.complaintId = await generateId("complaint");
  await Complaint.create(doc);
}

// ---------- 10. Tickets ----------
const ticketItems = plan.filter((item) => item.ticket).sort((a, b) => a.times.open - b.times.open);
const ticketDocs = [];
for (const item of ticketItems) {
  const t = item.times;
  const stagesByStatus = {
    open: ["open"],
    assigned: ["open", "assigned"],
    in_progress: ["open", "assigned", "in_progress"],
    on_hold: ["open", "assigned", "in_progress", "on_hold"],
    resolved: ["open", "assigned", "in_progress", "resolved"],
    closed: ["open", "assigned", "in_progress", "resolved", "closed"],
  };
  const text = {
    open: `Ticket opened from ${item.complaintDoc ? "a verified citizen complaint" : "an AI detection"}.`,
    assigned: `Assigned to ${item.team?.name}.`,
    in_progress: "Crew reached the site. Work started.",
    on_hold: item.holdReason,
    resolved: "Pothole filled and compacted. Photos uploaded.",
    closed: "Officer checked the repair on site and closed the ticket.",
  };
  const actor = { open: item.reviewedBy, assigned: admin, in_progress: item.worker, on_hold: item.worker, resolved: item.worker, closed: item.reviewedBy };
  const timeline = stagesByStatus[item.ticket].map((status) => ({ status, note: text[status], by: actor[status]?._id, at: t[status] }));

  const notes = [];
  if (item.ticket === "in_progress") notes.push({ text: "Barricades placed around the pothole.", by: item.worker._id, at: t.in_progress });
  if (item.ticket === "on_hold") notes.push({ text: item.holdReason, by: item.worker._id, at: t.on_hold });
  if (["resolved", "closed"].includes(item.ticket)) notes.push({ text: "Cold-mix patch applied and rolled.", by: item.worker._id, at: t.resolved });

  const last = t.closed || t.resolved || t.on_hold || t.in_progress || t.assigned || t.open;
  ticketDocs.push({
    ticketId: await generateId("ticket"),
    issue: `${SEVERITY_LABELS[item.severity]} pothole on ${item.road.name}`,
    severity: item.severity,
    priority: item.severity,
    source: item.complaintDoc ? "complaint" : "ai_detection",
    pothole: item._id,
    complaint: item.complaintDoc?._id,
    road: item.road._id, ward: item.ward._id, latitude: item.latitude, longitude: item.longitude,
    assignedTeam: item.team?._id, assignedTo: item.worker?._id,
    createdBy: item.reviewedBy._id,
    status: item.ticket,
    activeFor: item.ticket === "closed" ? undefined : item._id,
    dueDate: item.dueDate,
    repairCost: item.repairCost,
    notes, timeline,
    completedAt: t.resolved,
    verifiedBy: t.closed ? item.reviewedBy._id : undefined,
    verifiedAt: t.closed,
    createdAt: t.open,
    isDemo: true,
    _last: last,
  });
}
for (const { _last, ...doc } of ticketDocs) await Ticket.create(doc);

// ---------- 11. Numbers that are calculated from the data above ----------
const foundPerInspection = {};
for (const item of plan) if (item.inspection) foundPerInspection[item.inspection._id] = (foundPerInspection[item.inspection._id] || 0) + 1;
for (const drive of inspections) {
  await Inspection.updateOne({ _id: drive._id }, { potholesFound: foundPerInspection[drive._id] || 0 });
  await Vehicle.updateOne({ _id: drive.vehicle }, { lastInspectionAt: drive.lastSyncAt || drive.startedAt });
}
// Road health: 100 minus a penalty for every pothole that still needs repair.
for (const road of roads) {
  const open = plan.filter((item) => String(item.road._id) === String(road._id) && ACTIVE_POTHOLE_STATUSES.includes(item.pothole));
  await Road.updateOne({ _id: road._id }, { healthScore: Math.max(0, 100 - open.reduce((sum, item) => sum + ROAD_HEALTH_PENALTY[item.severity], 0)) });
}

// The models set updatedAt = createdAt on insert. Move it to the time of the last real event.
const raw = (Model, id, date) => Model.collection.updateOne({ _id: id }, { $set: { updatedAt: date } });
for (const item of plan) await raw(Pothole, item._id, item.times ? Object.values(item.times).at(-1) : item.reviewedAt || item.detectedAt);
for (const doc of complaintDocs) await raw(Complaint, doc._id, doc.timeline.at(-1).at);
for (const doc of ticketDocs) await Ticket.collection.updateOne({ ticketId: doc.ticketId }, { $set: { updatedAt: doc._last } });

// ---------- 12. Notifications (each one describes something that really is in the data) ----------
const potholeById = Object.fromEntries(plan.map((item) => [String(item._id), item]));
const ticketRows = await Ticket.find({ isDemo: true }).lean();
const notifications = [];
const notify = (user, type, title, message, link, ageHours, dedupeKey) =>
  notifications.push({ user: user._id, type, title, message, link, ...(dedupeKey ? { dedupeKey } : {}), read: ageHours > 48 || rand() < 0.3, createdAt: new Date(now.getTime() - ageHours * HOUR), isDemo: true });

for (const item of plan.filter((p) => p.severity === "critical" && ["detected", "confirmed", "assigned"].includes(p.pothole))) {
  notify(admin, "critical_pothole", `Critical pothole ${item.potholeId}`, `${item.road.name}, Ward ${String(item.ward.number).padStart(2, "0")}`, `/map?pothole=${item.potholeId}`, between(1, 30));
}
for (const c of complaintDocs.filter((d) => ["submitted", "under_review"].includes(d.status))) {
  notify(officers[0], "new_complaint", `New complaint ${c.complaintId}`, c.description.slice(0, 120), `/complaints/${c.complaintId}`, between(1, 60));
}
for (const ticket of ticketRows.filter((tk) => tk.status === "assigned").slice(0, 4)) {
  const worker = workers.find((w) => String(w._id) === String(ticket.assignedTo));
  if (worker) notify(worker, "ticket_assigned", `Ticket ${ticket.ticketId} assigned`, ticket.issue, `/tickets/${ticket.ticketId}`, between(2, 70));
}
for (const ticket of ticketRows.filter((tk) => ["open", "assigned", "in_progress", "on_hold"].includes(tk.status) && tk.dueDate < now).slice(0, 3)) {
  notify(admin, "ticket_overdue", `Ticket ${ticket.ticketId} is overdue`, ticket.issue, `/tickets/${ticket.ticketId}`, between(3, 40), `overdue:${ticket.ticketId}`);
}
for (const ticket of ticketRows.filter((tk) => tk.status === "resolved").slice(0, 3)) {
  notify(officers[0], "repair_completed", `Repair completed: ${ticket.ticketId}`, `${ticket.issue}. Waiting for your verification.`, `/tickets/${ticket.ticketId}`, between(2, 60));
}
for (const c of complaintDocs.filter((d) => ["resolved", "closed"].includes(d.status)).slice(0, 4)) {
  notify({ _id: c.reporter }, "complaint_resolved", `Complaint ${c.complaintId} resolved`, "The road problem you reported has been repaired.", `/complaints/${c.complaintId}`, between(5, 200));
}
await Notification.create(notifications);

// ---------- 13. Report ----------
const counts = {
  users: await User.countDocuments({ isDemo: true }),
  wards: await Ward.countDocuments(), roads: await Road.countDocuments(), teams: await Team.countDocuments(),
  vehicles: await Vehicle.countDocuments(), inspections: await Inspection.countDocuments(),
  potholes: await Pothole.countDocuments(), complaints: await Complaint.countDocuments(),
  tickets: await Ticket.countDocuments(), notifications: await Notification.countDocuments(),
};
console.log("Demo data is ready:\n");
for (const [name, count] of Object.entries(counts)) console.log(`  ${name.padEnd(14)} ${count}`);
console.log(`\nDemo accounts (password: ${DEMO_PASSWORD}):`);
for (const account of demoAccounts) console.log(`  ${account.email.padEnd(26)} ${account.role}`);

await mongoose.disconnect();
