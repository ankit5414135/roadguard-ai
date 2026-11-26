// The RoadGuard assistant.
//
// HONEST DESCRIPTION: this is NOT a language model. It is a rule-based assistant: it recognises what you ask
// (keywords and record ids like TKT-3001), looks the answer up in the real database, and writes it out.
// Two rules keep it safe:
//   1. Every answer is gated by the same permission table as the rest of the app (lib/permissions.js), and record
//      look-ups go through the same services the pages use, so it can never show you more than the pages do.
//   2. It only reads. It never changes anything.

import { connectDB } from "@/lib/db";
import { COMPLAINT_CATEGORY_LABELS, COMPLAINT_STATUS_LABELS, INSPECTION_STATUS_LABELS, POTHOLE_STATUS_LABELS, SEVERITY_LABELS, TICKET_STATUS_LABELS, ACTIVE_POTHOLE_STATUSES } from "@/lib/constants";
import { dueLabel, formatWardNumber } from "@/lib/format";
import { can, PERMISSIONS } from "@/lib/permissions";
import { ROLES } from "@/lib/roles";
import { ChatConversation, Complaint, Inspection, Pothole, User } from "@/models";
import { getAnalytics } from "@/services/analyticsService";
import { getComplaint } from "@/services/complaintService";
import { getInspection } from "@/services/inspectionService";
import { getMapPothole, getVisibleStatuses } from "@/services/mapService";
import { listTeams } from "@/services/teamService";
import { getTicket, listTickets } from "@/services/ticketService";

export const MAX_STORED_MESSAGES = 100;
const FINISHED_TICKET = ["resolved", "closed"];

// ---------------------------------------------------------------------------------------------
// What each role can ask. Shown as tappable suggestions.
// ---------------------------------------------------------------------------------------------
export function suggestionsFor(role) {
  if (role === ROLES.CITIZEN) return ["How do I report a pothole?", "My complaints", "What do the complaint statuses mean?", "Critical potholes"];
  if (role === ROLES.FIELD_WORKER) return ["My jobs", "What is due next?", "Overdue tickets", "How do I finish a repair?", "My team"];
  if (role === ROLES.INSPECTION_OFFICER) return ["Summary", "Overdue tickets", "Critical potholes", "Potholes to review", "Worst roads"];
  return ["Summary", "Overdue tickets", "Critical potholes", "Worst roads", "Team workload", "How many users?"];
}

const reply = (text, links = [], suggestions) => ({ text, links, ...(suggestions ? { suggestions } : {}) });
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const refuse = (what, user) => reply(`${what} is not available for your account. Ask me something else: ${suggestionsFor(user.role).slice(0, 3).map((s) => `"${s}"`).join(", ")}.`);

// All tickets this person may see that match the filters (a few pages at most).
async function collectTickets(user, filters, maxPages = 5) {
  const out = [];
  for (let page = 1; page <= maxPages; page++) {
    const r = await listTickets(user, { ...filters, page });
    out.push(...r.items);
    if (page >= r.pages) break;
  }
  return out;
}
const ticketLine = (t) => `${t.ticketId}: ${t.issue}${t.roadName ? ` on ${t.roadName}` : ""} (${TICKET_STATUS_LABELS[t.status]}${t.dueDate && !["resolved", "closed"].includes(t.status) ? `, ${dueLabel(t.dueDate)}` : ""})`;
const ticketLinks = (items) => items.slice(0, 5).map((t) => ({ label: t.ticketId, href: `/tickets/${t.ticketId}` }));

// ---------------------------------------------------------------------------------------------
// Record look-ups by id
// ---------------------------------------------------------------------------------------------
async function lookup(user, kind, id) {
  if (kind === "CMP") {
    const c = await getComplaint(user, id);
    if (!c) return null;
    const lines = [`${c.complaintId} is ${COMPLAINT_STATUS_LABELS[c.status]}.`, `${COMPLAINT_CATEGORY_LABELS[c.category]}${c.roadName ? ` on ${c.roadName}` : ""}${c.severity ? `, ${SEVERITY_LABELS[c.severity]} severity` : ""}.`];
    if (c.reporter) lines.push(`Reported by ${c.reporter.name}.`);
    if (c.ticket) lines.push(`Repair ticket: ${c.ticket.ticketId} (${TICKET_STATUS_LABELS[c.ticket.status]}).`);
    const last = c.timeline[c.timeline.length - 1];
    if (last?.note) lines.push(`Latest note: ${last.note}`);
    return reply(lines.join(" "), [{ label: c.complaintId, href: `/complaints/${c.complaintId}` }]);
  }
  if (kind === "TKT") {
    const t = await getTicket(user, id);
    if (!t) return null;
    const lines = [`${t.ticketId} (${t.issue}) is ${TICKET_STATUS_LABELS[t.status]}, priority ${SEVERITY_LABELS[t.priority]}.`];
    if (t.roadName) lines.push(`Road: ${t.roadName}.`);
    lines.push(t.team ? `Team: ${t.team}${t.worker ? `, worker ${t.worker}` : ""}.` : "Not assigned to a team yet.");
    if (t.dueDate && !FINISHED_TICKET.includes(t.status)) lines.push(`It is ${dueLabel(t.dueDate)}.`);
    return reply(lines.join(" "), [{ label: t.ticketId, href: `/tickets/${t.ticketId}` }]);
  }
  if (kind === "PTH") {
    const p = await getMapPothole(user, id);
    if (!p) return null;
    return reply(`${p.potholeId} is a ${SEVERITY_LABELS[p.severity].toLowerCase()} severity pothole on ${p.road}${p.wardNumber ? ` (${formatWardNumber(p.wardNumber)})` : ""}. Status: ${POTHOLE_STATUS_LABELS[p.status]}.`, [{ label: "Show on map", href: `/map?pothole=${p.potholeId}` }]);
  }
  if (kind === "INS") {
    if (!can(user.role, PERMISSIONS.INSPECTIONS_VIEW)) return "denied";
    const d = await getInspection(user, id);
    if (!d) return null;
    return reply(`${d.inspectionId} (${d.routeName}) is ${INSPECTION_STATUS_LABELS[d.status]}: ${d.progress}% of ${d.totalKm} km covered, ${plural(d.foundTotal, "pothole")} found. Vehicle ${d.vehicle}, officer ${d.officer}.`, [{ label: d.inspectionId, href: `/inspections/${d.inspectionId}` }]);
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Intents. First match wins, so the more specific ones come first.
// ---------------------------------------------------------------------------------------------
const intents = [
  {
    name: "help",
    test: /^(hi|hello|hey|help|what can you (do|help)|who are you)\b|\bwhat can (you|i) (do|ask)\b/i,
    run: (user) => reply(`I am the RoadGuard assistant. I answer from the live system data that your account is allowed to see, and I only read: I never change anything. I am rule-based, not a general AI, so ask about your work: ${suggestionsFor(user.role).map((s) => `"${s}"`).join(", ")}. You can also give me an id such as TKT-3001, CMP-1001 or PTH-1001.`),
  },
  {
    name: "howto-report",
    test: /\b(how|where)\b.*\b(report|file|submit|raise|lodge|make)\b.*\b(pothole|complaint|problem|road)\b|\breport (a )?(pothole|problem)\b/i,
    run: (user) =>
      can(user.role, PERMISSIONS.COMPLAINTS_CREATE)
        ? reply("To report a road problem: open Complaints, choose New complaint, pick the type, describe it, mark the place on the map (or use your location), add a photo if you can, and send. An officer will review it and you can follow its progress.", [{ label: "Report a problem", href: "/complaints/new" }])
        : reply("Road problems are reported by citizens through the Complaints page. Staff can also upload road photos to AI Detection to find potholes.", can(user.role, PERMISSIONS.DETECTION_RUN) ? [{ label: "AI Detection", href: "/detection" }] : []),
  },
  {
    name: "complaint-statuses",
    test: /\b(complaint|report)\b.*\b(status(es)?|stages?|mean|workflow|steps)\b|\bwhat do(es)? .*status/i,
    run: () => reply("A complaint moves through: Submitted, AI Analysis, Under Review, Verified, Assigned, In Progress, Resolved and Closed. An officer can also Reject it if it is not a real road problem. You are told at each step, and the complaint page shows the full history."),
  },
  {
    name: "howto-ticket",
    test: /\b(how)\b.*\b(assign|open|create|raise)\b.*\b(ticket|team|job)\b/i,
    run: (user) =>
      can(user.role, PERMISSIONS.TICKETS_CREATE)
        ? reply("Open a ticket from Tickets, New ticket, choosing a confirmed pothole (or from a verified complaint). Then open the ticket and use Assign to pick a repair team and worker; the due date follows the priority.", [{ label: "New ticket", href: "/tickets/new" }])
        : refuse("Creating tickets", user),
  },
  {
    name: "howto-repair",
    test: /\b(how)\b.*\b(finish|complete|work on|start|close|mark)\b.*\b(repair|ticket|job)\b|\b(repair|ticket) (workflow|process|steps)\b/i,
    run: (user) =>
      can(user.role, PERMISSIONS.TICKETS_WORK)
        ? reply("Open the ticket assigned to you. Press Start when you begin, add a photo of the finished repair and press Finish (you can Pause with a reason if you must stop). An officer then checks the work and closes the ticket, or sends it back with a note.", [{ label: "My jobs", href: "/tickets" }])
        : can(user.role, PERMISSIONS.TICKETS_VIEW)
          ? reply("A ticket goes Open, Assigned (to a team and worker), In Progress, Resolved (the worker says it is done) and then Closed after an officer checks it. Open Tickets to assign, check or follow any of them.", [{ label: "Tickets", href: "/tickets" }])
          : reply("Repair tickets are handled by staff and repair teams. You can follow your own complaint, which shows when a repair is assigned and finished."),
  },
  {
    name: "overdue",
    test: /\boverdue|\blate\b|\bbehind schedule\b|\bpast due\b/i,
    permission: PERMISSIONS.TICKETS_VIEW,
    deny: "Overdue tickets",
    run: async (user) => {
      const items = await collectTickets(user, { overdue: true });
      if (!items.length) return reply(can(user.role, PERMISSIONS.TICKETS_VIEWALL) ? "No repair tickets are overdue right now." : "None of your tickets are overdue. Well done.");
      return reply(`${plural(items.length, "ticket")} ${items.length === 1 ? "is" : "are"} overdue${can(user.role, PERMISSIONS.TICKETS_VIEWALL) ? "" : " for you and your team"}. ${items.slice(0, 5).map(ticketLine).join("; ")}.`, [...ticketLinks(items), { label: "All overdue", href: "/tickets?overdue=1" }]);
    },
  },
  {
    name: "next-due",
    test: /\b(due next|next due|what is due|what's due|due soon|next job|next ticket)\b/i,
    permission: PERMISSIONS.TICKETS_VIEW,
    deny: "Your due dates",
    run: async (user) => {
      const items = (await collectTickets(user, {})).filter((t) => !FINISHED_TICKET.includes(t.status) && t.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
      if (!items.length) return reply("Nothing is waiting to be done right now.");
      return reply(`Next due: ${ticketLine(items[0])}.${items[1] ? ` After that: ${ticketLine(items[1])}.` : ""}`, ticketLinks(items.slice(0, 2)));
    },
  },
  {
    name: "my-tickets",
    test: /\b(my|our)\b.*\b(jobs?|tasks?|tickets?|repairs?|work)\b|^(jobs?|tasks?|tickets?)$|\bassigned to me\b/i,
    permission: PERMISSIONS.TICKETS_VIEW,
    deny: "Repair tickets",
    run: async (user) => {
      const items = (await collectTickets(user, {})).filter((t) => !FINISHED_TICKET.includes(t.status));
      if (!items.length) return reply("You have no unfinished tickets right now.", [{ label: "Tickets", href: "/tickets" }]);
      return reply(`You have ${plural(items.length, "unfinished ticket")}: ${items.slice(0, 5).map(ticketLine).join("; ")}${items.length > 5 ? "; and more" : ""}.`, [...ticketLinks(items), { label: "All tickets", href: "/tickets" }]);
    },
  },
  {
    name: "my-complaints",
    test: /\b(my|mine)\b.*\b(complaints?|reports?)\b|\bcomplaints? (status|so far)\b|^complaints?$/i,
    permission: PERMISSIONS.COMPLAINTS_VIEW,
    deny: "Complaints",
    run: async (user) => {
      await connectDB();
      if (can(user.role, PERMISSIONS.COMPLAINTS_VIEWALL)) {
        const rows = await Complaint.find().select("status").lean();
        const waiting = rows.filter((c) => ["submitted", "ai_analysis", "under_review"].includes(c.status)).length;
        const open = rows.filter((c) => !["resolved", "closed", "rejected"].includes(c.status)).length;
        return reply(`There are ${plural(rows.length, "complaint")} in total: ${waiting} waiting for review and ${open} not yet resolved.`, [{ label: "Complaints", href: "/complaints" }]);
      }
      const mine = await Complaint.find({ reporter: user.id }).sort({ createdAt: -1 }).select("complaintId status category").lean();
      if (!mine.length) return reply("You have not reported anything yet.", can(user.role, PERMISSIONS.COMPLAINTS_CREATE) ? [{ label: "Report a problem", href: "/complaints/new" }] : []);
      return reply(`You have filed ${plural(mine.length, "complaint")}. Latest: ${mine.slice(0, 5).map((c) => `${c.complaintId} (${COMPLAINT_CATEGORY_LABELS[c.category]}, ${COMPLAINT_STATUS_LABELS[c.status]})`).join("; ")}.`, [...mine.slice(0, 5).map((c) => ({ label: c.complaintId, href: `/complaints/${c.complaintId}` })), { label: "All my complaints", href: "/complaints" }]);
    },
  },
  {
    name: "review",
    test: /\b(to review|need(s)? review|pending review|unreviewed|awaiting review|review queue)\b/i,
    permission: PERMISSIONS.POTHOLES_REVIEW,
    deny: "The review queue",
    run: async () => {
      await connectDB();
      const n = await Pothole.countDocuments({ status: "detected" });
      return reply(n ? `${plural(n, "pothole")} ${n === 1 ? "is" : "are"} waiting for an officer to confirm or reject.` : "Nothing is waiting for review.", [{ label: "Open on the map", href: "/map?status=detected" }]);
    },
  },
  {
    name: "critical",
    test: /\b(critical|urgent|worst potholes?|dangerous|severe)\b/i,
    run: async (user) => {
      await connectDB();
      const visible = getVisibleStatuses(user.role).filter((s) => ACTIVE_POTHOLE_STATUSES.includes(s));
      const rows = await Pothole.find({ severity: "critical", status: { $in: visible } }).sort({ detectedAt: -1 }).limit(100).populate("road", "name").lean();
      if (!rows.length) return reply("There are no critical potholes waiting for repair.");
      return reply(`${plural(rows.length, "critical pothole")} need repair. Newest: ${rows.slice(0, 5).map((p) => `${p.potholeId} on ${p.road?.name || "an unnamed road"} (${POTHOLE_STATUS_LABELS[p.status]})`).join("; ")}.`, [...rows.slice(0, 5).map((p) => ({ label: p.potholeId, href: `/map?pothole=${p.potholeId}` })), { label: "Critical on the map", href: "/map?severity=critical" }]);
    },
  },
  {
    name: "worst-roads",
    test: /\b(worst|bad(dest)?|poor(est)?|damaged)\b.*\broads?\b|\broad health\b/i,
    permission: PERMISSIONS.ANALYTICS_VIEW,
    deny: "Road health",
    run: async () => {
      const { roads } = await getAnalytics(30);
      if (!roads.worst.length) return reply("There are no roads yet.");
      return reply(`Average road health is ${roads.health.average}/100 across ${roads.health.total} roads. Worst: ${roads.worst.slice(0, 3).map((r) => `${r.name} (${r.healthScore}/100, ${plural(r.activePotholes, "pothole")} to repair)`).join("; ")}.`, [{ label: "Analytics", href: "/analytics" }]);
    },
  },
  {
    name: "wards",
    test: /\bwards?\b/i,
    permission: PERMISSIONS.ANALYTICS_VIEW,
    deny: "Ward figures",
    run: async () => {
      const { wards } = await getAnalytics(30);
      const top = wards.filter((w) => w.activePotholes > 0).slice(0, 3);
      if (!top.length) return reply("No ward has potholes waiting for repair.");
      return reply(`Wards with the most potholes to repair: ${top.map((w) => `${formatWardNumber(w.number)} ${w.name} (${w.activePotholes}, ${w.severe} critical or high)`).join("; ")}.`, [{ label: "Analytics", href: "/analytics" }]);
    },
  },
  {
    name: "teams",
    test: /\b(teams?|crews?|workload)\b/i,
    permission: PERMISSIONS.TEAMS_VIEW,
    deny: "Team information",
    run: async (user) => {
      const teams = await listTeams(user);
      if (!teams.length) return reply(can(user.role, PERMISSIONS.TEAMS_VIEWALL) ? "There are no teams yet." : "You are not in a repair team yet.");
      return reply(`${teams.map((t) => `${t.name} (leader ${t.leader}, ${plural(t.memberCount, "member")}): ${t.stats.open} open, ${t.stats.overdue} overdue`).join("; ")}.`, teams.slice(0, 5).map((t) => ({ label: t.name, href: `/teams/${t.id}` })));
    },
  },
  {
    name: "users",
    test: /\b(how many|number of|count)\b.*\busers?\b|\busers?\b.*\b(count|total)\b/i,
    permission: PERMISSIONS.USERS_VIEW,
    deny: "User numbers",
    run: async (user) => {
      await connectDB();
      const users = await User.find(user.role === ROLES.SUPER_ADMIN ? {} : { role: { $ne: ROLES.SUPER_ADMIN } }).select("role status").lean();
      const by = users.reduce((acc, u) => ((acc[u.role] = (acc[u.role] || 0) + 1), acc), {});
      return reply(`There are ${plural(users.length, "user")} (${users.filter((u) => u.status !== "active").length} disabled): ${Object.entries(by).map(([r, n]) => `${n} ${r.replace("_", " ")}`).join(", ")}.`, [{ label: "Users", href: "/users" }]);
    },
  },
  {
    name: "inspections",
    test: /\b(inspections?|drives?|vehicles?)\b/i,
    permission: PERMISSIONS.INSPECTIONS_VIEW,
    deny: "Inspection information",
    run: async () => {
      await connectDB();
      const [running, planned, done] = await Promise.all([Inspection.countDocuments({ status: "in_progress" }), Inspection.countDocuments({ status: "planned" }), Inspection.countDocuments({ status: "completed" })]);
      return reply(`${running} inspection drive${running === 1 ? " is" : "s are"} running, ${planned} planned and ${done} completed.`, [{ label: "Inspections", href: "/inspections" }]);
    },
  },
  {
    name: "reports",
    test: /\b(reports?|export|download|csv)\b/i,
    permission: PERMISSIONS.REPORTS_VIEW,
    deny: "Reports",
    run: () => reply("Open Reports, choose potholes, complaints, tickets or inspection drives, pick a date range, then download a CSV or print it.", [{ label: "Reports", href: "/reports" }]),
  },
  {
    name: "summary",
    test: /\b(summary|overview|status|how are we doing|dashboard|today|numbers|stats)\b/i,
    run: async (user) => {
      if (can(user.role, PERMISSIONS.ANALYTICS_VIEW)) {
        const { headline: h } = await getAnalytics(30);
        return reply(`Right now: ${plural(h.activePotholes, "pothole")} need repair (${h.criticalActive} critical), ${plural(h.openTickets, "ticket")} open (${h.overdueTickets} overdue, ${h.awaitingCheck} waiting for a check). In the last 30 days: ${h.potholesFound.value} found, ${h.repairsFinished.value} repairs finished, ${h.complaints.value} complaints received.`, [{ label: "Analytics", href: "/analytics" }]);
      }
      if (can(user.role, PERMISSIONS.TICKETS_VIEW)) {
        const items = await collectTickets(user, {});
        const open = items.filter((t) => !FINISHED_TICKET.includes(t.status));
        return reply(`You have ${plural(open.length, "unfinished ticket")}, ${open.filter((t) => t.overdue).length} overdue, and ${items.filter((t) => t.status === "closed").length} closed.`, [{ label: "Tickets", href: "/tickets" }]);
      }
      await connectDB();
      const mine = await Complaint.find({ reporter: user.id }).select("status").lean();
      const done = mine.filter((c) => ["resolved", "closed"].includes(c.status)).length;
      return reply(mine.length ? `You have filed ${plural(mine.length, "complaint")}: ${done} resolved, ${mine.length - done} still in progress.` : "You have not reported anything yet.", [{ label: "Complaints", href: "/complaints" }]);
    },
  },
];

// ---------------------------------------------------------------------------------------------
// The answer
// ---------------------------------------------------------------------------------------------
const ID = /\b(CMP|TKT|PTH|INS)-(\d{3,8})\b/i;
const PAGE_ENTITY = /^\/(?:tickets\/(TKT-\d+)|complaints\/(CMP-\d+)|inspections\/(INS-\d+))\/?$/i;

export async function answer(user, rawText, page = "") {
  await connectDB();
  const text = rawText.trim();
  if (!can(user.role, PERMISSIONS.CHAT_USE)) return reply("You cannot use the assistant.");

  // 1. a record id in the question, or "this ticket" on a record's page
  let match = text.match(ID);
  let kind = match?.[1].toUpperCase(), id = match && `${kind}-${match[2]}`;
  if (!match) {
    const path = String(page).split("?")[0];
    const onPage = path.match(PAGE_ENTITY);
    const potholeOnMap = /^\/map/.test(page) && String(page).match(/pothole=(PTH-\d+)/i);
    const ref = onPage ? onPage[1] || onPage[2] || onPage[3] : potholeOnMap ? potholeOnMap[1] : null;
    if (ref && /\b(this|it|here|current)\b/i.test(text)) { id = ref.toUpperCase(); kind = id.slice(0, 3); }
  }
  if (id) {
    const found = await lookup(user, kind, id);
    if (found === "denied") return refuse("Inspection drives", user);
    // not found and "not allowed" give the same answer, like the pages do
    return found || reply(`I could not find ${id} among the records you can see. Check the id and try again.`);
  }

  // 2. intents
  for (const intent of intents) {
    if (!intent.test.test(text)) continue;
    if (intent.permission && !can(user.role, intent.permission)) return refuse(intent.deny, user);
    return intent.run(user);
  }

  // 3. not understood
  return reply(`I did not understand that. I can help with things like ${suggestionsFor(user.role).slice(0, 4).map((s) => `"${s}"`).join(", ")}, or look up a record by its id (for example TKT-3001).`);
}

// ---------------------------------------------------------------------------------------------
// Stored conversation (one per person)
// ---------------------------------------------------------------------------------------------
export async function getConversation(user) {
  await connectDB();
  const convo = await ChatConversation.findOne({ user: user.id }).sort({ updatedAt: -1 }).lean();
  return { messages: (convo?.messages || []).map((m) => ({ role: m.role, content: m.content, links: m.links || [], createdAt: m.createdAt })), suggestions: suggestionsFor(user.role) };
}

export async function ask(user, message, page) {
  await connectDB();
  const result = await answer(user, message, page);
  const now = new Date();
  let convo = await ChatConversation.findOne({ user: user.id }).sort({ updatedAt: -1 });
  if (!convo) convo = new ChatConversation({ user: user.id, title: message.slice(0, 60), messages: [] });
  convo.messages.push({ role: "user", content: message, createdAt: now }, { role: "assistant", content: result.text, links: result.links, createdAt: new Date() });
  if (convo.messages.length > MAX_STORED_MESSAGES) convo.messages = convo.messages.slice(-MAX_STORED_MESSAGES);
  convo.context = { page: String(page || "").slice(0, 200), entityType: "", entityId: "" };
  await convo.save();
  return { reply: { role: "assistant", content: result.text, links: result.links }, suggestions: result.suggestions || suggestionsFor(user.role) };
}

export async function clearConversation(user) {
  await connectDB();
  const r = await ChatConversation.deleteMany({ user: user.id });
  return { cleared: r.deletedCount || 0 };
}
