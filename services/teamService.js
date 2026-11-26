// Repair teams: who is in them, their workload, and the rules for changing them. Relative imports so plain Node scripts can use it too.
//   * A team has one leader and members. All of them are active field workers.
//   * The leader is always one of the members, and a worker belongs to at most one team.
//   * A worker with unfinished tickets cannot be taken out of the team, and a team with ticket history cannot be deleted.

import { connectDB } from "../lib/db.js";
import { can, PERMISSIONS } from "../lib/permissions.js";
import { Team, Ticket, User } from "../models/index.js";

const OPEN = ["open", "assigned", "in_progress", "on_hold"];
const UNFINISHED_FOR_WORKER = ["assigned", "in_progress", "on_hold", "resolved"];
const seesAll = (user) => can(user.role, PERMISSIONS.TEAMS_VIEWALL);

async function stats(teamIds) {
  const rows = await Ticket.aggregate([
    { $match: { assignedTeam: { $in: teamIds } } },
    { $group: { _id: { team: "$assignedTeam", status: "$status" }, count: { $sum: 1 } } },
  ]);
  const overdueRows = await Ticket.aggregate([
    { $match: { assignedTeam: { $in: teamIds }, status: { $in: OPEN }, dueDate: { $lt: new Date() } } },
    { $group: { _id: "$assignedTeam", count: { $sum: 1 } } },
  ]);
  const byTeam = {};
  for (const r of rows) {
    const key = String(r._id.team);
    byTeam[key] ||= { open: 0, resolved: 0, closed: 0, total: 0, overdue: 0, byStatus: {} };
    byTeam[key].byStatus[r._id.status] = r.count;
    byTeam[key].total += r.count;
    if (OPEN.includes(r._id.status)) byTeam[key].open += r.count;
    if (r._id.status === "resolved") byTeam[key].resolved += r.count;
    if (r._id.status === "closed") byTeam[key].closed += r.count;
  }
  for (const r of overdueRows) {
    const key = String(r._id);
    byTeam[key] ||= { open: 0, resolved: 0, closed: 0, total: 0, overdue: 0, byStatus: {} };
    byTeam[key].overdue = r.count;
  }
  return byTeam;
}
const emptyStats = { open: 0, resolved: 0, closed: 0, total: 0, overdue: 0, byStatus: {} };

function card(t, st) {
  return {
    id: String(t._id),
    name: t.name,
    leader: t.leader?.name || "No leader",
    memberCount: (t.members || []).length,
    stats: st || emptyStats,
  };
}

// Staff see every team. A field worker sees only the team they belong to.
export async function listTeams(user) {
  await connectDB();
  const match = seesAll(user) ? {} : { $or: [{ leader: user.id }, { members: user.id }] };
  const teams = await Team.find(match).sort({ name: 1 }).populate("leader", "name").lean();
  const st = await stats(teams.map((t) => t._id));
  return teams.map((t) => card(t, st[String(t._id)]));
}

export async function getTeam(user, id) {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) return null;
  await connectDB();
  const team = await Team.findOne({ _id: id, ...(seesAll(user) ? {} : { $or: [{ leader: user.id }, { members: user.id }] }) })
    .populate("leader", "name")
    .populate("members", "name email phone status role")
    .lean();
  if (!team) return null;
  const st = (await stats([team._id]))[String(team._id)] || emptyStats;
  // Tickets are internal work: staff and the team itself see them (the same people who may open /tickets for this team)
  const tickets = await Ticket.find({ assignedTeam: team._id }).sort({ createdAt: -1 }).limit(8).populate("assignedTo", "name").lean();
  const workloads = await Ticket.aggregate([
    { $match: { assignedTeam: team._id, status: { $in: UNFINISHED_FOR_WORKER } } },
    { $group: { _id: "$assignedTo", count: { $sum: 1 } } },
  ]);
  const busy = Object.fromEntries(workloads.map((w) => [String(w._id), w.count]));
  return {
    ...card(team, st),
    leaderId: team.leader ? String(team.leader._id) : "",
    members: (team.members || []).map((m) => ({
      id: String(m._id), name: m.name, email: seesAll(user) ? m.email : "", status: m.status, role: m.role,
      isLeader: String(m._id) === String(team.leader?._id), unfinished: busy[String(m._id)] || 0,
    })),
    recentTickets: tickets.map((t) => ({ ticketId: t.ticketId, issue: t.issue, status: t.status, worker: t.assignedTo?.name || "" })),
    canManage: can(user.role, PERMISSIONS.TEAMS_MANAGE),
  };
}

// Active field workers, with the team each one is in already (for the team form).
export async function getWorkerOptions() {
  await connectDB();
  const [workers, teams] = await Promise.all([
    User.find({ role: "field_worker", status: "active" }).sort({ name: 1 }).select("name").lean(),
    Team.find().select("name leader members").lean(),
  ]);
  const teamOf = {};
  for (const t of teams) for (const m of new Set([...(t.members || []).map(String), ...(t.leader ? [String(t.leader)] : [])])) teamOf[m] = { id: String(t._id), name: t.name };
  return workers.map((w) => ({ id: String(w._id), name: w.name, team: teamOf[String(w._id)] || null }));
}

// Validates leader + members. Returns { ids } (leader first, no duplicates) or { error, status, fieldErrors }.
async function checkPeople(leaderId, memberIds, ignoreTeamId) {
  const ids = [...new Set([leaderId, ...memberIds])];
  const workers = await User.find({ _id: { $in: ids }, role: "field_worker", status: "active" }).select("name").lean();
  if (workers.length !== ids.length) {
    const found = new Set(workers.map((w) => String(w._id)));
    const leaderBad = !found.has(leaderId);
    return {
      error: leaderBad ? "The leader must be an active field worker." : "Every member must be an active field worker.",
      status: 400,
      fieldErrors: leaderBad ? { leaderId: "Choose an active field worker" } : { memberIds: "Every member must be an active field worker" },
    };
  }
  const elsewhere = await Team.find({ ...(ignoreTeamId ? { _id: { $ne: ignoreTeamId } } : {}), $or: [{ leader: { $in: ids } }, { members: { $in: ids } }] }).select("name leader members").lean();
  if (elsewhere.length) {
    const taken = workers.filter((w) => elsewhere.some((t) => String(t.leader) === String(w._id) || (t.members || []).some((m) => String(m) === String(w._id))));
    return {
      error: `${taken.map((w) => w.name).join(", ")} ${taken.length === 1 ? "is" : "are"} already in another team. A worker can be in one team only.`,
      status: 409,
      fieldErrors: { memberIds: "Already in another team" },
    };
  }
  return { ids };
}

export async function createTeam(user, { name, leaderId, memberIds }) {
  await connectDB();
  if (await Team.exists({ name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } })) {
    return { error: "A team with this name already exists.", status: 409, fieldErrors: { name: "Name already used" } };
  }
  const people = await checkPeople(leaderId, memberIds);
  if (people.error) return people;
  try {
    const team = await Team.create({ name, leader: leaderId, members: people.ids });
    return { team: { id: String(team._id), name: team.name } };
  } catch (err) {
    if (err?.code === 11000) return { error: "A team with this name already exists.", status: 409, fieldErrors: { name: "Name already used" } };
    throw err;
  }
}

export async function updateTeam(user, id, { name, leaderId, memberIds }) {
  await connectDB();
  const team = await Team.findById(id).lean();
  if (!team) return { error: "Team not found.", status: 404 };
  if (await Team.exists({ _id: { $ne: team._id }, name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } })) {
    return { error: "A team with this name already exists.", status: 409, fieldErrors: { name: "Name already used" } };
  }
  const people = await checkPeople(leaderId, memberIds, team._id);
  if (people.error) return people;

  // Someone leaving the team must not have unfinished repair work for it.
  const leaving = (team.members || []).map(String).filter((m) => !people.ids.includes(m));
  if (leaving.length) {
    const busy = await Ticket.aggregate([
      { $match: { assignedTeam: team._id, assignedTo: { $in: team.members.filter((m) => leaving.includes(String(m))) }, status: { $in: UNFINISHED_FOR_WORKER } } },
      { $group: { _id: "$assignedTo", count: { $sum: 1 } } },
    ]);
    if (busy.length) {
      const names = (await User.find({ _id: { $in: busy.map((b) => b._id) } }).select("name").lean()).map((u) => u.name);
      return { error: `${names.join(", ")} still ${names.length === 1 ? "has" : "have"} unfinished repair tickets for this team. They can leave when the work is done.`, status: 409, fieldErrors: { memberIds: "Has unfinished tickets" } };
    }
  }
  try {
    await Team.updateOne({ _id: team._id }, { $set: { name, leader: leaderId, members: people.ids } });
  } catch (err) {
    if (err?.code === 11000) return { error: "A team with this name already exists.", status: 409, fieldErrors: { name: "Name already used" } };
    throw err;
  }
  return { team: { id: String(team._id), name } };
}

export async function deleteTeam(user, id) {
  await connectDB();
  const team = await Team.findById(id).lean();
  if (!team) return { error: "Team not found.", status: 404 };
  const tickets = await Ticket.countDocuments({ assignedTeam: team._id });
  if (tickets) return { error: `${team.name} has ${tickets} ticket${tickets === 1 ? "" : "s"} in its history, so it cannot be deleted. Rename it or take its members out instead.`, status: 409 };
  await Team.deleteOne({ _id: team._id });
  return { ok: true };
}
