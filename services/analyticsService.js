// Analytics: every number is calculated from the real records (potholes, complaints, tickets, roads).
// Nothing here is estimated or invented. The period only changes what is counted "in the period";
// the "right now" figures (active potholes, open tickets, road health) always describe today.
//
// The collections are small enough to read the needed fields and count in JavaScript, which keeps the
// rules readable. For very large data these loops would become database aggregations.

import { connectDB } from "@/lib/db";
import { ACTIVE_POTHOLE_STATUSES, SEVERITIES, TICKET_PRIORITIES } from "@/lib/constants";
import { Complaint, Pothole, Road, Team, Ticket, Ward } from "@/models";

const DAY = 864e5;
const WORKING = ["open", "assigned", "in_progress", "on_hold"]; // same meaning of "overdue" as the Tickets page
const FINISHED = ["resolved", "closed"];
const BUCKET_DAYS = { 30: 1, 90: 7, 180: 14, 365: 30 };

const round1 = (n) => Math.round(n * 10) / 10;
const avg = (list) => (list.length ? round1(list.reduce((a, b) => a + b, 0) / list.length) : null);
const label = (date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const inRange = (value, from, to) => value && new Date(value) >= from && new Date(value) < to;
const count = (list, pick) => list.reduce((acc, item) => ((acc[pick(item)] = (acc[pick(item)] || 0) + 1), acc), {});

// Change against the previous period of the same length, as a whole percent. null when there is nothing to compare with.
function change(now, before) {
  if (!before) return null;
  return Math.round(((now - before) / before) * 100);
}

export async function getAnalytics(days = 90) {
  await connectDB();
  const nowDate = new Date();
  const end = new Date(Math.floor(nowDate.getTime() / DAY) * DAY + DAY); // start of tomorrow (UTC): includes today
  const start = new Date(end.getTime() - days * DAY);
  const prevStart = new Date(start.getTime() - days * DAY);

  const [potholes, complaints, tickets, roads, wards, teams] = await Promise.all([
    Pothole.find().select("severity status ward road detectedAt").lean(),
    Complaint.find({ createdAt: { $gte: prevStart } }).select("category status createdAt ward").lean(),
    Ticket.find().select("priority status assignedTeam dueDate completedAt createdAt repairCost").lean(),
    Road.find().select("name ward roadType healthScore lengthKm").lean(),
    Ward.find().sort({ number: 1 }).select("number name population").lean(),
    Team.find().select("name").lean(),
  ]);

  const real = potholes.filter((p) => p.status !== "rejected");
  const foundNow = real.filter((p) => inRange(p.detectedAt, start, end));
  const foundBefore = real.filter((p) => inRange(p.detectedAt, prevStart, start));
  const complaintsNow = complaints.filter((c) => inRange(c.createdAt, start, end));
  const complaintsBefore = complaints.filter((c) => inRange(c.createdAt, prevStart, start));
  const finishedAll = tickets.filter((t) => FINISHED.includes(t.status) && t.completedAt);
  const finishedNow = finishedAll.filter((t) => inRange(t.completedAt, start, end));
  const finishedBefore = finishedAll.filter((t) => inRange(t.completedAt, prevStart, start));

  // ---- trend ----
  const size = BUCKET_DAYS[days] || 7;
  const buckets = Math.ceil(days / size);
  const labels = Array.from({ length: buckets }, (_, i) => label(new Date(start.getTime() + i * size * DAY)));
  const series = (items, dateOf) => {
    const values = Array(buckets).fill(0);
    for (const item of items) {
      const i = Math.floor((new Date(dateOf(item)) - start) / (size * DAY));
      if (i >= 0 && i < buckets) values[i]++;
    }
    return values;
  };
  const trend = {
    labels,
    bucketDays: size,
    series: [
      { key: "found", name: "Potholes found", values: series(foundNow, (p) => p.detectedAt) },
      { key: "complaints", name: "Complaints received", values: series(complaintsNow, (c) => c.createdAt) },
      { key: "repairs", name: "Repairs finished", values: series(finishedNow, (t) => t.completedAt) },
    ],
  };

  // ---- potholes right now ----
  const active = potholes.filter((p) => ACTIVE_POTHOLE_STATUSES.includes(p.status));
  const activeBySeverity = count(active, (p) => p.severity);
  const potholeStatus = count(potholes, (p) => p.status);

  // ---- complaints in the period ----
  const complaintCategories = count(complaintsNow, (c) => c.category);
  const complaintStatus = count(complaintsNow, (c) => c.status);
  const resolvedComplaints = (complaintStatus.resolved || 0) + (complaintStatus.closed || 0);

  // ---- repairs in the period ----
  const days_ = finishedNow.map((t) => (t.completedAt - t.createdAt) / DAY);
  const withDue = finishedNow.filter((t) => t.dueDate);
  const onTime = withDue.filter((t) => t.completedAt <= t.dueDate).length;
  const byPriority = TICKET_PRIORITIES.map((priority) => {
    const rows = finishedNow.filter((t) => t.priority === priority);
    return { priority, finished: rows.length, avgDays: avg(rows.map((t) => (t.completedAt - t.createdAt) / DAY)) };
  });
  const workingTickets = tickets.filter((t) => WORKING.includes(t.status));
  const overdue = workingTickets.filter((t) => t.dueDate && t.dueDate < nowDate);
  const repairs = {
    finished: finishedNow.length,
    avgDays: avg(days_),
    onTimeRate: withDue.length ? Math.round((onTime / withDue.length) * 100) : null,
    totalCost: finishedNow.reduce((sum, t) => sum + (t.repairCost || 0), 0),
    costKnown: finishedNow.filter((t) => t.repairCost != null).length,
    byPriority,
  };

  // ---- wards ----
  const roadsByWard = {};
  for (const r of roads) (roadsByWard[String(r.ward)] ||= []).push(r);
  const wardRows = wards.map((w) => {
    const id = String(w._id);
    const wardActive = active.filter((p) => String(p.ward) === id);
    const wr = roadsByWard[id] || [];
    return {
      id,
      number: w.number,
      name: w.name,
      population: w.population || 0,
      activePotholes: wardActive.length,
      severe: wardActive.filter((p) => p.severity === "critical" || p.severity === "high").length,
      complaints: complaintsNow.filter((c) => String(c.ward) === id).length,
      openTickets: 0,
      roads: wr.length,
      avgHealth: wr.length ? Math.round(wr.reduce((s, r) => s + r.healthScore, 0) / wr.length) : null,
    };
  });
  wardRows.sort((a, b) => b.activePotholes - a.activePotholes || a.number - b.number);

  // ---- roads ----
  const activeByRoad = count(active.filter((p) => p.road), (p) => String(p.road));
  const wardName = Object.fromEntries(wards.map((w) => [String(w._id), w]));
  const worstRoads = [...roads]
    .sort((a, b) => a.healthScore - b.healthScore || a.name.localeCompare(b.name))
    .slice(0, 8)
    .map((r) => ({ id: String(r._id), name: r.name, ward: wardName[String(r.ward)]?.name || "", healthScore: r.healthScore, activePotholes: activeByRoad[String(r._id)] || 0, lengthKm: r.lengthKm }));
  const health = {
    average: roads.length ? Math.round(roads.reduce((s, r) => s + r.healthScore, 0) / roads.length) : null,
    good: roads.filter((r) => r.healthScore >= 80).length,
    fair: roads.filter((r) => r.healthScore >= 50 && r.healthScore < 80).length,
    poor: roads.filter((r) => r.healthScore < 50).length,
    total: roads.length,
  };

  // ---- teams ----
  const teamRows = teams.map((t) => {
    const id = String(t._id);
    const mine = tickets.filter((x) => String(x.assignedTeam) === id);
    const done = finishedNow.filter((x) => String(x.assignedTeam) === id);
    return {
      id,
      name: t.name,
      finished: done.length,
      avgDays: avg(done.map((x) => (x.completedAt - x.createdAt) / DAY)),
      open: mine.filter((x) => WORKING.includes(x.status)).length,
      overdue: mine.filter((x) => WORKING.includes(x.status) && x.dueDate && x.dueDate < nowDate).length,
      cost: done.reduce((s, x) => s + (x.repairCost || 0), 0),
    };
  });
  teamRows.sort((a, b) => b.finished - a.finished || a.name.localeCompare(b.name));
  // tickets per ward (open now)
  const openTicketsByWard = count(
    (await Ticket.find({ status: { $in: WORKING }, ward: { $exists: true } }).select("ward").lean()),
    (t) => String(t.ward)
  );
  for (const w of wardRows) w.openTickets = openTicketsByWard[w.id] || 0;

  return {
    period: { days, from: start.toISOString(), to: end.toISOString(), generatedAt: nowDate.toISOString() },
    headline: {
      potholesFound: { value: foundNow.length, change: change(foundNow.length, foundBefore.length) },
      complaints: { value: complaintsNow.length, change: change(complaintsNow.length, complaintsBefore.length) },
      repairsFinished: { value: finishedNow.length, change: change(finishedNow.length, finishedBefore.length) },
      activePotholes: active.length,
      criticalActive: activeBySeverity.critical || 0,
      openTickets: workingTickets.length,
      overdueTickets: overdue.length,
      awaitingCheck: tickets.filter((t) => t.status === "resolved").length,
      complaintResolutionRate: complaintsNow.length ? Math.round((resolvedComplaints / complaintsNow.length) * 100) : null,
    },
    trend,
    potholes: { active: SEVERITIES.map((s) => ({ severity: s, count: activeBySeverity[s] || 0 })), byStatus: potholeStatus },
    complaints: { categories: complaintCategories, statuses: complaintStatus, total: complaintsNow.length },
    repairs,
    wards: wardRows,
    roads: { worst: worstRoads, health },
    teams: teamRows,
  };
}
