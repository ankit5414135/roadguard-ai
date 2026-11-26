// Global search. One question, several kinds of records, and every kind is checked against the same permissions
// as its own page: a citizen finds only their own complaints and the potholes shown on the public map; a worker only
// their own and their team's tickets; users and inspections only appear for those who may open those pages.

import { connectDB } from "@/lib/db";
import { COMPLAINT_CATEGORY_LABELS, COMPLAINT_STATUS_LABELS, INSPECTION_STATUS_LABELS, POTHOLE_STATUS_LABELS, SEVERITY_LABELS, TICKET_STATUS_LABELS } from "@/lib/constants";
import { formatWardNumber } from "@/lib/format";
import { can, PERMISSIONS } from "@/lib/permissions";
import { getRoleLabel, ROLES } from "@/lib/roles";
import { Inspection, Pothole, Road, User, Ward } from "@/models";
import { listComplaints } from "@/services/complaintService";
import { getVisibleStatuses } from "@/services/mapService";
import { listTeams } from "@/services/teamService";
import { listTickets } from "@/services/ticketService";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function search(user, q, limit = 6) {
  await connectDB();
  const rx = { $regex: escapeRegex(q), $options: "i" };
  const lower = q.toLowerCase();
  const groups = [];
  const add = (key, label, total, items) => { if (total > 0) groups.push({ key, label, total, items }); };

  if (can(user.role, PERMISSIONS.COMPLAINTS_VIEW)) {
    const r = await listComplaints(user, { q });
    add("complaints", "Complaints", r.total, r.items.slice(0, limit).map((c) => ({ id: c.complaintId, title: c.complaintId, subtitle: `${COMPLAINT_CATEGORY_LABELS[c.category]} · ${COMPLAINT_STATUS_LABELS[c.status]}${c.roadName ? ` · ${c.roadName}` : ""}`, href: `/complaints/${c.complaintId}` })));
  }
  if (can(user.role, PERMISSIONS.TICKETS_VIEW)) {
    const r = await listTickets(user, { q });
    add("tickets", "Tickets", r.total, r.items.slice(0, limit).map((t) => ({ id: t.ticketId, title: t.ticketId, subtitle: `${t.issue} · ${TICKET_STATUS_LABELS[t.status]}${t.roadName ? ` · ${t.roadName}` : ""}`, href: `/tickets/${t.ticketId}` })));
  }

  // potholes: by id, or sitting on a road that matches
  const visible = getVisibleStatuses(user.role);
  const roads = await Road.find({ name: rx }).sort({ name: 1 }).limit(50).populate("ward", "number name").lean();
  const potholeMatch = { status: { $in: visible }, $or: [{ potholeId: rx }, ...(roads.length ? [{ road: { $in: roads.map((r) => r._id) } }] : [])] };
  const [potholeTotal, potholes] = await Promise.all([Pothole.countDocuments(potholeMatch), Pothole.find(potholeMatch).sort({ detectedAt: -1 }).limit(limit).populate("road", "name").lean()]);
  add("potholes", "Potholes", potholeTotal, potholes.map((p) => ({ id: p.potholeId, title: p.potholeId, subtitle: `${SEVERITY_LABELS[p.severity]} · ${POTHOLE_STATUS_LABELS[p.status]}${p.road?.name ? ` · ${p.road.name}` : ""}`, href: `/map?pothole=${p.potholeId}` })));

  add("roads", "Roads", roads.length, roads.slice(0, limit).map((r) => ({ id: String(r._id), title: r.name, subtitle: `${r.ward ? `${formatWardNumber(r.ward.number)} ${r.ward.name} · ` : ""}health ${r.healthScore}/100`, href: `/map?road=${r._id}` })));

  const wardNumber = q.match(/^(?:ward\s*)?0*(\d{1,3})$/i);
  const wardFilter = wardNumber ? { $or: [{ number: Number(wardNumber[1]) }, { name: rx }] } : { name: rx };
  const wards = await Ward.find(wardFilter).sort({ number: 1 }).limit(limit).lean();
  add("wards", "Wards", wards.length, wards.map((w) => ({ id: String(w._id), title: `${formatWardNumber(w.number)} ${w.name}`, subtitle: w.population ? `Population ${w.population.toLocaleString("en-IN")}` : "Ward", href: `/map?ward=${w.number}` })));

  if (can(user.role, PERMISSIONS.TEAMS_VIEW)) {
    const teams = (await listTeams(user)).filter((t) => t.name.toLowerCase().includes(lower));
    add("teams", "Teams", teams.length, teams.slice(0, limit).map((t) => ({ id: t.id, title: t.name, subtitle: `Leader ${t.leader} · ${t.memberCount} member${t.memberCount === 1 ? "" : "s"}`, href: `/teams/${t.id}` })));
  }
  if (can(user.role, PERMISSIONS.INSPECTIONS_VIEW)) {
    const match = { $or: [{ inspectionId: rx }, { routeName: rx }] };
    const [total, rows] = await Promise.all([Inspection.countDocuments(match), Inspection.find(match).sort({ createdAt: -1 }).limit(limit).lean()]);
    add("inspections", "Inspection drives", total, rows.map((d) => ({ id: d.inspectionId, title: d.inspectionId, subtitle: `${d.routeName} · ${INSPECTION_STATUS_LABELS[d.status]}`, href: `/inspections/${d.inspectionId}` })));
  }
  if (can(user.role, PERMISSIONS.USERS_VIEW)) {
    const match = { $or: [{ name: rx }, { email: rx }], ...(user.role === ROLES.SUPER_ADMIN ? {} : { role: { $ne: ROLES.SUPER_ADMIN } }) };
    const [total, rows] = await Promise.all([User.countDocuments(match), User.find(match).sort({ name: 1 }).limit(limit).lean()]);
    add("users", "Users", total, rows.map((u) => ({ id: String(u._id), title: u.name, subtitle: `${u.email} · ${getRoleLabel(u.role)}`, href: `/users/${u._id}` })));
  }

  return { q, total: groups.reduce((s, g) => s + g.total, 0), groups };
}
