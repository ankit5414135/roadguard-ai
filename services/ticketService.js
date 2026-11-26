// Everything about maintenance tickets: opening, listing, details, assignment and the repair workflow.
// Relative imports so plain Node scripts can use it too.
//
// The workflow:   open -> assigned -> in_progress <-> on_hold -> resolved -> closed
//   * An officer or admin opens a ticket for a confirmed pothole and assigns a team + worker.
//   * The assigned worker starts, pauses, resumes and finishes the repair.
//   * An officer or admin checks the finished repair: close it, or send it back to the worker.
// Every change is written to the ticket timeline, and the pothole and the citizen's complaint follow along.

import { connectDB } from "../lib/db.js";
import { ACTIVE_TICKET_STATUSES, SEVERITY_LABELS, TICKET_DUE_DAYS } from "../lib/constants.js";
import { generateId } from "../lib/ids.js";
import { can, PERMISSIONS } from "../lib/permissions.js";
import { getRoleLabel } from "../lib/roles.js";
import { Complaint, Notification, Pothole, Team, Ticket, User } from "../models/index.js";
import { saveUpload } from "./fileStorage.js";
import { recalculateRoadHealth } from "./roadService.js";

export const PAGE_SIZE = 15;
const WORKING = ["open", "assigned", "in_progress", "on_hold"]; // not finished yet (used for "overdue")
const DAY = 864e5;
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const seesAll = (user) => can(user.role, PERMISSIONS.TICKETS_VIEWALL);

// ---------------------------------------------------------------------------------------------
// Who may see which ticket
// ---------------------------------------------------------------------------------------------
// Staff see everything. A field worker sees tickets assigned to them and tickets of a team they belong to.
async function visibilityFilter(user) {
  if (seesAll(user)) return {};
  const teams = await Team.find({ $or: [{ leader: user.id }, { members: user.id }] }).select("_id").lean();
  return { $or: [{ assignedTo: user.id }, { assignedTeam: { $in: teams.map((t) => t._id) } }] };
}

const populateAll = (query) =>
  query
    .populate("pothole", "potholeId status image latitude longitude")
    .populate("complaint", "complaintId image status")
    .populate("road", "name")
    .populate("ward", "number name")
    .populate("assignedTeam", "name")
    .populate("assignedTo", "name")
    .populate("timeline.by", "name role")
    .populate("notes.by", "name role");

function actorName(by, viewer) {
  if (!by) return "System";
  if (String(by._id || by) === viewer.id) return "You";
  if (!by.name) return "Staff";
  return `${by.name} (${getRoleLabel(by.role)})`;
}

const isOverdue = (t) => WORKING.includes(t.status) && t.dueDate && new Date(t.dueDate) < new Date();

function card(t) {
  return {
    id: String(t._id),
    ticketId: t.ticketId,
    issue: t.issue,
    severity: t.severity,
    priority: t.priority,
    status: t.status,
    roadName: t.road?.name || "",
    wardNumber: t.ward?.number ?? null,
    team: t.assignedTeam?.name || "",
    worker: t.assignedTo?.name || "",
    dueDate: t.dueDate || null,
    overdue: Boolean(isOverdue(t)),
    createdAt: t.createdAt,
  };
}

// What this person can do on this ticket right now. The screen only shows these buttons, and the API checks the same rules.
function abilities(t, user) {
  const mine = t.assignedTo && String(t.assignedTo._id || t.assignedTo) === user.id;
  const worker = can(user.role, PERMISSIONS.TICKETS_WORK) && mine;
  return {
    assign: can(user.role, PERMISSIONS.TICKETS_ASSIGN) && ["open", "assigned"].includes(t.status),
    start: worker && t.status === "assigned",
    hold: worker && t.status === "in_progress",
    resume: worker && t.status === "on_hold",
    resolve: worker && t.status === "in_progress",
    photo: worker && t.status === "in_progress",
    verify: can(user.role, PERMISSIONS.TICKETS_VERIFY) && t.status === "resolved",
    note: t.status !== "closed" && (seesAll(user) || worker),
  };
}

function serialize(t, user) {
  return {
    ...card(t),
    latitude: t.latitude,
    longitude: t.longitude,
    ward: t.ward ? { number: t.ward.number, name: t.ward.name } : null,
    source: t.source,
    pothole: t.pothole ? { potholeId: t.pothole.potholeId, status: t.pothole.status } : null,
    complaint: t.complaint ? { complaintId: t.complaint.complaintId } : null,
    teamId: t.assignedTeam ? String(t.assignedTeam._id) : "",
    workerId: t.assignedTo ? String(t.assignedTo._id) : "",
    repairCost: t.repairCost ?? null,
    completedAt: t.completedAt || null,
    verifiedAt: t.verifiedAt || null,
    beforePhoto: t.beforePhoto || t.pothole?.image || t.complaint?.image || "",
    afterPhoto: t.afterPhoto || "",
    notes: (t.notes || []).map((n) => ({ text: n.text, at: n.at, by: actorName(n.by, user) })),
    timeline: (t.timeline || []).map((e) => ({ status: e.status, note: e.note, at: e.at, by: actorName(e.by, user) })),
    can: abilities(t, user),
  };
}

// ---------------------------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------------------------
export async function listTickets(user, filters = {}) {
  await connectDB();
  const and = [await visibilityFilter(user)];
  if (filters.status) and.push({ status: filters.status });
  if (filters.priority) and.push({ priority: filters.priority });
  if (filters.overdue) and.push({ status: { $in: WORKING }, dueDate: { $lt: new Date() } });
  if (filters.q) {
    const rx = { $regex: escapeRegex(filters.q), $options: "i" };
    and.push({ $or: [{ ticketId: rx }, { issue: rx }] });
  }
  const match = { $and: and };
  const page = filters.page || 1;

  const [total, rows] = await Promise.all([
    Ticket.countDocuments(match),
    Ticket.find(match).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).populate("road", "name").populate("ward", "number").populate("assignedTeam", "name").populate("assignedTo", "name").lean(),
  ]);
  return { total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), items: rows.map(card) };
}

// null when the ticket does not exist or this person may not see it (the same answer, on purpose).
export async function getTicket(user, ticketId) {
  await connectDB();
  const t = await populateAll(Ticket.findOne({ $and: [{ ticketId }, await visibilityFilter(user)] })).lean();
  return t ? serialize(t, user) : null;
}

// Teams for the assignment form: only active field workers are offered.
export async function getAssignableTeams() {
  await connectDB();
  const teams = await Team.find().sort({ name: 1 }).populate("leader", "name status role").populate("members", "name status role").lean();
  return teams.map((team) => {
    const people = [team.leader, ...team.members].filter((u) => u && u.status === "active" && u.role === "field_worker");
    const unique = [...new Map(people.map((u) => [String(u._id), u])).values()];
    return {
      id: String(team._id),
      name: team.name,
      leaderId: team.leader ? String(team.leader._id) : "",
      workers: unique.map((u) => ({ id: String(u._id), name: u.name })),
    };
  }).filter((team) => team.workers.length > 0);
}

// Confirmed potholes that still wait for a ticket: the choices on the "new ticket" page.
export async function getPotholesAwaitingTicket() {
  await connectDB();
  const potholes = await Pothole.find({ status: "confirmed" }).sort({ detectedAt: -1 }).limit(200).populate("road", "name").populate("ward", "number").lean();
  const busy = new Set((await Ticket.find({ pothole: { $in: potholes.map((p) => p._id) }, status: { $in: ACTIVE_TICKET_STATUSES } }).select("pothole").lean()).map((t) => String(t.pothole)));
  return potholes.filter((p) => !busy.has(String(p._id))).map((p) => ({
    potholeId: p.potholeId,
    severity: p.severity,
    road: p.road?.name || "Unknown road",
    wardNumber: p.ward?.number ?? null,
    source: p.source,
  }));
}

// The open ticket of each pothole (for links on the map and the complaint page). { PTH-1001: { ticketId, status } }
export async function getActiveTicketsByPothole(potholeObjectIds) {
  if (!potholeObjectIds.length) return {};
  const rows = await Ticket.find({ activeFor: { $in: potholeObjectIds } }).select("ticketId status activeFor").lean();
  return Object.fromEntries(rows.map((t) => [String(t.activeFor), { ticketId: t.ticketId, status: t.status }]));
}

// ---------------------------------------------------------------------------------------------
// Opening a ticket
// ---------------------------------------------------------------------------------------------
export async function createTicket(user, { potholeId, priority, note }) {
  await connectDB();
  const pothole = await Pothole.findOne({ potholeId }).populate("road", "name").lean();
  if (!pothole) return { error: "Pothole not found.", status: 404, fieldErrors: { potholeId: "Pothole not found." } };
  if (pothole.status !== "confirmed") {
    return { error: "Only a confirmed pothole that is waiting for assignment can get a ticket.", status: 409 };
  }
  const existing = await Ticket.findOne({ pothole: pothole._id, status: { $in: ACTIVE_TICKET_STATUSES } }).select("ticketId").lean();
  if (existing) return { error: `${existing.ticketId} is already open for this pothole.`, status: 409 };

  const chosen = priority || pothole.severity;
  const now = new Date();
  const complaint = pothole.originComplaint
    ? { _id: pothole.originComplaint }
    : await Complaint.findOne({ pothole: pothole._id, status: { $in: ["verified", "assigned", "in_progress"] } }).select("_id").lean();

  let ticket;
  try {
    ticket = await Ticket.create({
      ticketId: await generateId("ticket"),
      issue: `${SEVERITY_LABELS[pothole.severity]} pothole on ${pothole.road?.name || "an unmapped road"}`,
      severity: pothole.severity,
      priority: chosen,
      source: complaint ? "complaint" : pothole.source === "manual" ? "manual" : "ai_detection",
      pothole: pothole._id,
      activeFor: pothole._id,
      complaint: complaint?._id,
      road: pothole.road?._id,
      ward: pothole.ward,
      latitude: pothole.latitude,
      longitude: pothole.longitude,
      createdBy: user.id,
      status: "open",
      dueDate: new Date(now.getTime() + TICKET_DUE_DAYS[chosen] * DAY),
      timeline: [{ status: "open", note: note || "Ticket opened. Waiting for a team.", by: user.id, at: now }],
    });
  } catch (err) {
    if (err?.code === 11000) return { error: "A ticket was just opened for this pothole by someone else.", status: 409 };
    throw err;
  }
  return { ticket: { ticketId: ticket.ticketId } };
}

// ---------------------------------------------------------------------------------------------
// The workflow
// ---------------------------------------------------------------------------------------------
const ACTION_PERMISSION = {
  assign: PERMISSIONS.TICKETS_ASSIGN,
  start: PERMISSIONS.TICKETS_WORK,
  hold: PERMISSIONS.TICKETS_WORK,
  resume: PERMISSIONS.TICKETS_WORK,
  resolve: PERMISSIONS.TICKETS_WORK,
  verify: PERMISSIONS.TICKETS_VERIFY,
  reject: PERMISSIONS.TICKETS_VERIFY,
};
const WORKER_ACTIONS = ["start", "hold", "resume", "resolve"];
// action -> [statuses it may start from, status it leads to]
const MOVES = {
  assign: [["open", "assigned"], "assigned"],
  start: [["assigned"], "in_progress"],
  hold: [["in_progress"], "on_hold"],
  resume: [["on_hold"], "in_progress"],
  resolve: [["in_progress"], "resolved"],
  verify: [["resolved"], "closed"],
  reject: [["resolved"], "in_progress"],
};
const TIMELINE_NOTE = {
  start: "Crew reached the site. Work started.",
  resume: "Work resumed.",
  resolve: "Repair finished. Waiting for an officer to check it.",
  verify: "Repair checked and approved. Ticket closed.",
  reject: "Repair sent back to the crew.",
  hold: "Work paused.",
};

async function notify(userIds, type, title, message, link) {
  const unique = [...new Set(userIds.filter(Boolean).map(String))];
  if (!unique.length) return;
  await Notification.insertMany(unique.map((user) => ({ user, type, title: title.slice(0, 120), message: (message || "").slice(0, 300), link })));
}

async function reviewerIds() {
  const rows = await User.find({ role: { $in: ["super_admin", "municipal_admin", "inspection_officer"] }, status: "active" }).select("_id").lean();
  return rows.map((u) => u._id);
}

// Keep the citizen's complaint in step with the repair.  Only moves a complaint forward from the listed statuses.
async function syncComplaints(potholeId, toStatus, fromStatuses, user, note, notifyType) {
  const complaints = await Complaint.find({ pothole: potholeId, status: { $in: fromStatuses } }).select("_id complaintId reporter").lean();
  for (const c of complaints) {
    const result = await Complaint.updateOne(
      { _id: c._id, status: { $in: fromStatuses } },
      { $set: { status: toStatus }, $push: { timeline: { status: toStatus, note, by: user.id, at: new Date() } } }
    );
    if (result.modifiedCount === 1 && notifyType) {
      await notify([c.reporter], notifyType, `${c.complaintId}: ${note}`.slice(0, 120), "Open the complaint to see the full history.", `/complaints/${c.complaintId}`);
    }
  }
}

async function movePothole(potholeId, roadId, toStatus, fromStatuses) {
  await Pothole.updateOne({ _id: potholeId, status: { $in: fromStatuses } }, { $set: { status: toStatus } });
  await recalculateRoadHealth(roadId); // "repaired" stops counting against the road; sending it back counts again
}

// Returns { ticket } or { error, status, fieldErrors }.
export async function applyTicketAction(user, ticketId, input) {
  await connectDB();
  const visible = await Ticket.findOne({ $and: [{ ticketId }, await visibilityFilter(user)] }).lean();
  if (!visible) return { error: "Ticket not found.", status: 404 }; // also when it belongs to another team

  const { action } = input;
  const mine = visible.assignedTo && String(visible.assignedTo) === user.id;

  // ----- a note: allowed for staff and for the assigned worker, never on a closed ticket -----
  if (action === "note") {
    if (!(seesAll(user) || (can(user.role, PERMISSIONS.TICKETS_WORK) && mine))) return { error: "You cannot add notes to this ticket.", status: 403 };
    const result = await Ticket.updateOne({ _id: visible._id, status: { $ne: "closed" } }, { $push: { notes: { text: input.note, by: user.id, at: new Date() } } });
    if (result.modifiedCount !== 1) return { error: "This ticket is closed.", status: 409 };
    return { ticket: await getTicket(user, ticketId) };
  }

  // ----- permission, then "is it yours" for the worker's actions -----
  if (!can(user.role, ACTION_PERMISSION[action])) return { error: "You do not have permission to do this.", status: 403 };
  if (WORKER_ACTIONS.includes(action) && !mine) return { error: "This ticket is assigned to someone else.", status: 403 };

  const [from, to] = MOVES[action];
  if (!from.includes(visible.status)) {
    return { error: `This ticket is ${visible.status.replace("_", " ")}, so it cannot be changed that way.`, status: 409 };
  }

  const now = new Date();
  const set = { status: to };
  const unset = {};
  let entryNote = input.note || TIMELINE_NOTE[action];
  let worker = null;

  if (action === "assign") {
    const team = await Team.findById(input.teamId).lean();
    if (!team) return { error: "That team does not exist.", status: 400, fieldErrors: { teamId: "That team does not exist." } };
    const members = [team.leader, ...team.members].filter(Boolean).map(String);
    const workerId = input.workerId || (team.leader ? String(team.leader) : "");
    if (!workerId) return { error: "Choose the worker who will do the repair.", status: 400, fieldErrors: { workerId: "Choose a worker" } };
    worker = await User.findOne({ _id: workerId, role: "field_worker", status: "active" }).select("name").lean();
    if (!worker || !members.includes(workerId)) return { error: "That worker is not an active member of the team.", status: 400, fieldErrors: { workerId: "Choose an active member of the team" } };
    set.assignedTeam = team._id;
    set.assignedTo = worker._id;
    entryNote = `Assigned to ${team.name}, worker ${worker.name}.${input.note ? " " + input.note : ""}`;
  }
  if (action === "resolve") {
    set.completedAt = now;
    if (input.repairCost !== undefined) set.repairCost = input.repairCost;
  }
  if (action === "verify") {
    set.verifiedBy = user.id;
    set.verifiedAt = now;
    unset.activeFor = ""; // the pothole is free for a new ticket if it ever breaks again
    if (input.note) entryNote = input.note;
  }
  if (action === "reject") unset.completedAt = "";

  const push = { timeline: { status: to, note: entryNote, by: user.id, at: now } };
  if (action === "resolve" && input.note) push.notes = { text: input.note, by: user.id, at: now };
  const update = { $set: set, $push: push };
  if (Object.keys(unset).length) update.$unset = unset;

  // The filter repeats the status we started from, so two people acting at the same moment cannot both win.
  const result = await Ticket.updateOne({ _id: visible._id, status: { $in: from } }, update);
  if (result.modifiedCount !== 1) return { error: "Someone else just changed this ticket. Reload to see the latest.", status: 409 };

  // ----- everything that follows the ticket: pothole, complaint, road health, notifications -----
  try {
    const potholeId = visible.pothole;
    if (action === "assign") {
      if (potholeId) await movePothole(potholeId, visible.road, "assigned", ["confirmed", "assigned"]);
      if (potholeId) await syncComplaints(potholeId, "assigned", ["verified"], user, "A repair team was assigned.", "complaint_update");
      await notify([worker._id], "ticket_assigned", `Ticket ${visible.ticketId} assigned to you`, visible.issue, `/tickets/${visible.ticketId}`);
    }
    if (action === "start" || action === "reject") {
      if (potholeId) await movePothole(potholeId, visible.road, "in_progress", ["assigned", "repaired", "in_progress"]);
      if (potholeId) {
        await syncComplaints(potholeId, "in_progress", action === "start" ? ["verified", "assigned"] : ["resolved"], user, action === "start" ? "Repair work started." : "The repair is being redone.", action === "start" ? "complaint_update" : null);
      }
    }
    if (action === "resolve") {
      if (potholeId) await movePothole(potholeId, visible.road, "repaired", ["assigned", "in_progress"]);
      if (potholeId) await syncComplaints(potholeId, "resolved", ["verified", "assigned", "in_progress"], user, "The repair was finished.", "complaint_resolved");
      await notify(await reviewerIds(), "repair_completed", `Repair completed: ${visible.ticketId}`, `${visible.issue}. Waiting for your check.`, `/tickets/${visible.ticketId}`);
    }
    if (action === "verify" && potholeId) await syncComplaints(potholeId, "closed", ["resolved"], user, "An officer checked the repair. Complaint closed.", null);
    if (action === "verify" || action === "reject") {
      await notify([visible.assignedTo], "ticket_update", action === "verify" ? `Ticket ${visible.ticketId} closed` : `Ticket ${visible.ticketId} sent back`, action === "verify" ? "Your repair was approved." : entryNote, `/tickets/${visible.ticketId}`);
    }
  } catch (err) {
    console.error("Ticket follow-up error:", err);
  }

  return { ticket: await getTicket(user, ticketId) };
}

// ---------------------------------------------------------------------------------------------
// After-repair photo (the "before" photo is the one already on the pothole or the complaint)
// ---------------------------------------------------------------------------------------------
export async function saveAfterPhoto(user, ticketId, image) {
  await connectDB();
  const t = await Ticket.findOne({ $and: [{ ticketId }, await visibilityFilter(user)] }).select("assignedTo status").lean();
  if (!t) return { error: "Ticket not found.", status: 404 };
  if (!can(user.role, PERMISSIONS.TICKETS_WORK) || String(t.assignedTo) !== user.id) return { error: "Only the assigned worker can add the repair photo.", status: 403 };
  if (t.status !== "in_progress") return { error: "Photos can be added while the repair is in progress.", status: 409 };

  const stored = await saveUpload(image.buffer, { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[image.mimeType]);
  await Ticket.updateOne({ _id: t._id, status: "in_progress" }, { $set: { afterPhoto: stored.url }, $push: { notes: { text: "Photo of the finished repair added.", by: user.id, at: new Date() } } });
  return { afterPhoto: stored.url };
}
