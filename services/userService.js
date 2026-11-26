// Business rules for user accounts. API routes and pages call these functions;
// the rules live here (not inside React components or route files).

import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { ROLES } from "@/lib/roles";
import { can, canManageRole, getAssignableRoles, PERMISSIONS } from "@/lib/permissions";
import { Complaint, DetectionScan, Inspection, Notification, Pothole, Team, Ticket, User, Vehicle } from "@/models";

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

const ok = (body, status = 200) => ({ status, body });
const fail = (status, error, fieldErrors) => ({ status, body: { error, ...(fieldErrors ? { fieldErrors } : {}) } });

// Turns a database document into a plain object that is safe to send to the browser.
// Note: passwordHash and reset tokens are never included.
function toPublicUser(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    phone: doc.phone || "",
    role: doc.role,
    status: doc.status,
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
    lastLoginAt: doc.lastLoginAt ? doc.lastLoginAt.toISOString() : null,
  };
}

// Super Admin accounts are only visible to Super Admins.
const visibleTo = (actor) => (actor.role === ROLES.SUPER_ADMIN ? {} : { role: { $ne: ROLES.SUPER_ADMIN } });

export async function listUsers(actor) {
  await connectDB();
  const docs = await User.find(visibleTo(actor)).sort({ createdAt: -1 }).lean();
  return docs.map(toPublicUser);
}

// ---------------------------------------------------------------------------------------------
// What an account is tied to. Used for the detail page and for the delete / role-change rules.
// ---------------------------------------------------------------------------------------------
async function getLinks(userId) {
  const [teams, openTickets, tickets, complaints, drives, openDrives, vehicles, potholes, scans] = await Promise.all([
    Team.find({ $or: [{ leader: userId }, { members: userId }] }).select("name leader").lean(),
    Ticket.countDocuments({ assignedTo: userId, status: { $in: ["assigned", "in_progress", "on_hold", "resolved"] } }),
    Ticket.countDocuments({ $or: [{ assignedTo: userId }, { createdBy: userId }, { verifiedBy: userId }] }),
    Complaint.countDocuments({ reporter: userId }),
    Inspection.countDocuments({ officer: userId }),
    Inspection.countDocuments({ officer: userId, status: { $in: ["planned", "in_progress"] } }),
    Vehicle.find({ assignedOfficer: userId }).select("vehicleId").lean(),
    Pothole.countDocuments({ $or: [{ detectedBy: userId }, { reviewedBy: userId }] }),
    DetectionScan.countDocuments({ uploadedBy: userId }),
  ]);
  return { teams, openTickets, tickets, complaints, drives, openDrives, vehicles, potholes, scans };
}
const hasRecords = (l) => l.teams.length + l.tickets + l.complaints + l.drives + l.vehicles.length + l.potholes + l.scans > 0;

function describeLinks(l) {
  const parts = [];
  if (l.teams.length) parts.push(`${l.teams.length} team${l.teams.length === 1 ? "" : "s"}`);
  if (l.tickets) parts.push(`${l.tickets} ticket${l.tickets === 1 ? "" : "s"}`);
  if (l.complaints) parts.push(`${l.complaints} complaint${l.complaints === 1 ? "" : "s"}`);
  if (l.drives) parts.push(`${l.drives} inspection drive${l.drives === 1 ? "" : "s"}`);
  if (l.vehicles.length) parts.push(`${l.vehicles.length} vehicle${l.vehicles.length === 1 ? "" : "s"}`);
  if (l.potholes) parts.push(`${l.potholes} pothole${l.potholes === 1 ? "" : "s"}`);
  if (l.scans) parts.push(`${l.scans} detection scan${l.scans === 1 ? "" : "s"}`);
  return parts;
}

// One account with its links and what the viewer may do with it. null when it does not exist (or is hidden from the viewer).
export async function getUserDetail(actor, id) {
  if (!OBJECT_ID.test(id)) return null;
  await connectDB();
  const doc = await User.findOne({ _id: id, ...visibleTo(actor) }).lean();
  if (!doc) return null;
  const links = await getLinks(doc._id);
  const self = String(doc._id) === actor.id;
  const manageable = can(actor.role, PERMISSIONS.USERS_MANAGE) && !self && canManageRole(actor.role, doc.role);
  return {
    user: toPublicUser(doc),
    self,
    links: {
      teams: links.teams.map((t) => ({ id: String(t._id), name: t.name, leader: String(t.leader) === String(doc._id) })),
      openTickets: links.openTickets,
      tickets: links.tickets,
      complaints: links.complaints,
      drives: links.drives,
      vehicles: links.vehicles.map((v) => v.vehicleId),
      summary: describeLinks(links),
    },
    can: {
      edit: manageable,
      delete: can(actor.role, PERMISSIONS.USERS_DELETE) && !self && canManageRole(actor.role, doc.role) && !hasRecords(links),
      deleteBlocked: can(actor.role, PERMISSIONS.USERS_DELETE) && !self && canManageRole(actor.role, doc.role) && hasRecords(links),
    },
    assignableRoles: manageable ? getAssignableRoles(actor.role) : [],
  };
}

// ---------------------------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------------------------
export async function createUser(actor, { name, email, phone, role, password, status }) {
  await connectDB();
  // Same hierarchy as editing: you can only create accounts ranked below you (Super Admin: any).
  if (!getAssignableRoles(actor.role).includes(role)) return fail(403, "You cannot create an account with that role.", { role: "You cannot assign that role" });
  if (await User.exists({ email })) return fail(409, "An account with this email already exists.", { email: "Email already registered" });

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const created = await User.create({ name, email, phone, role, status, passwordHash });
    return ok({ user: toPublicUser(created) }, 201);
  } catch (error) {
    if (error?.code === 11000) return fail(409, "An account with this email already exists.", { email: "Email already registered" });
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------
// Update
// ---------------------------------------------------------------------------------------------
export async function updateUser(actor, id, changes) {
  if (!OBJECT_ID.test(id)) return fail(400, "Invalid user id.");

  await connectDB();
  const target = await User.findOne({ _id: id, ...visibleTo(actor) });
  if (!target) return fail(404, "User not found.");

  // Nobody can lock themselves out by demoting or disabling their own account.
  if (target._id.toString() === actor.id) {
    return fail(403, "You cannot change your own account here. Use Settings for your own details.");
  }

  // Hierarchy: you can only manage accounts ranked below you (Super Admin can manage everyone).
  if (!canManageRole(actor.role, target.role)) {
    return fail(403, "You cannot manage this account.");
  }

  if (changes.role !== undefined && changes.role !== target.role) {
    if (!getAssignableRoles(actor.role).includes(changes.role)) return fail(403, "You cannot assign that role.");

    // Do not leave work behind that only a field worker / officer can do.
    const links = await getLinks(target._id);
    if (target.role === ROLES.FIELD_WORKER && changes.role !== ROLES.FIELD_WORKER && links.teams.length) {
      return fail(409, `${target.name} is in ${links.teams.length === 1 ? "a repair team" : "repair teams"} (${links.teams.map((t) => t.name).join(", ")}). Remove them from the team first.`, { role: "Still in a repair team" });
    }
    if (target.role === ROLES.FIELD_WORKER && changes.role !== ROLES.FIELD_WORKER && links.openTickets) {
      return fail(409, `${target.name} still has ${links.openTickets} unfinished repair ticket${links.openTickets === 1 ? "" : "s"}. Let them finish or close ${links.openTickets === 1 ? "it" : "them"} first.`, { role: "Has unfinished tickets" });
    }
    if (target.role === ROLES.INSPECTION_OFFICER && changes.role !== ROLES.INSPECTION_OFFICER) {
      if (links.openDrives) return fail(409, `${target.name} has ${links.openDrives} planned or running inspection drive${links.openDrives === 1 ? "" : "s"}. Complete or cancel ${links.openDrives === 1 ? "it" : "them"} first.`, { role: "Has open drives" });
      if (links.vehicles.length) return fail(409, `${target.name} is the officer of ${links.vehicles.map((v) => v.vehicleId).join(", ")}. Assign another officer on the Vehicles page first.`, { role: "Still assigned to a vehicle" });
    }
    target.role = changes.role;
  }
  if (changes.status !== undefined) target.status = changes.status;
  if (changes.name !== undefined) target.name = changes.name;
  if (changes.phone !== undefined) target.phone = changes.phone;
  if (changes.password !== undefined) { target.passwordHash = await bcrypt.hash(changes.password, 12); target.sessionsValidAfter = new Date(); }
  // A new password invalidates any reset link that was still open
  if (changes.password !== undefined) {
    target.resetTokenHash = undefined;
    target.resetTokenExpires = undefined;
  }

  await target.save();
  return ok({ user: toPublicUser(target) });
}

// ---------------------------------------------------------------------------------------------
// Delete (Super Admin only). Only accounts with no records can go: the history must keep its people.
// ---------------------------------------------------------------------------------------------
export async function deleteUser(actor, id) {
  if (!OBJECT_ID.test(id)) return fail(400, "Invalid user id.");

  await connectDB();
  const target = await User.findById(id);
  if (!target) return fail(404, "User not found.");

  if (target._id.toString() === actor.id) return fail(403, "You cannot delete your own account.");
  if (!canManageRole(actor.role, target.role)) return fail(403, "You cannot manage this account.");

  const links = await getLinks(target._id);
  if (hasRecords(links)) {
    return fail(409, `${target.name} has records (${describeLinks(links).join(", ")}), so the account cannot be deleted. Disable it instead.`);
  }

  await Notification.deleteMany({ user: target._id });
  await target.deleteOne();
  return ok({ message: "User deleted." });
}
