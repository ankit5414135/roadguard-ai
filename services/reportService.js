// Reports: plain tables built from the real records, for a date range. The same rows feed the on-screen
// preview, the CSV download and the print view, so they can never disagree.

import { connectDB } from "@/lib/db";
import { COMPLAINT_CATEGORY_LABELS, COMPLAINT_STATUS_LABELS, INSPECTION_STATUS_LABELS, POTHOLE_SOURCE_LABELS, POTHOLE_STATUS_LABELS, SEVERITY_LABELS, TICKET_STATUS_LABELS } from "@/lib/constants";
import { formatWardNumber } from "@/lib/format";
import { Complaint, Inspection, Pothole, Ticket } from "@/models";

export const MAX_ROWS = 5000;
const WORKING = ["open", "assigned", "in_progress", "on_hold"];
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");
const lbl = (map, v) => (v ? map[v] || v : "");
const ward = (w) => (w ? `${formatWardNumber(w.number)} ${w.name}` : "");

// "2026-08-01" .. "2026-11-06" -> [from 00:00 UTC, day after `to` 00:00 UTC)
export function rangeOf({ from, to }) {
  const gte = from ? new Date(from + "T00:00:00Z") : undefined;
  const lt = to ? new Date(new Date(to + "T00:00:00Z").getTime() + 864e5) : undefined;
  return { gte, lt };
}
const between = (field, { gte, lt }) => (gte || lt ? { [field]: { ...(gte ? { $gte: gte } : {}), ...(lt ? { $lt: lt } : {}) } } : {});

export const REPORTS = {
  potholes: {
    title: "Potholes",
    dateLabel: "Date detected",
    columns: [
      ["id", "Pothole ID"], ["severity", "Severity"], ["status", "Status"], ["source", "Source"], ["ward", "Ward"], ["road", "Road"],
      ["latitude", "Latitude"], ["longitude", "Longitude"], ["confidence", "AI confidence %"], ["length", "Length m"], ["width", "Width m"], ["detected", "Detected"], ["reviewed", "Reviewed"],
    ],
    async rows(range) {
      const docs = await Pothole.find(between("detectedAt", range)).sort({ detectedAt: -1 }).limit(MAX_ROWS + 1).populate("road", "name").populate("ward", "number name").lean();
      return docs.map((p) => ({
        id: p.potholeId, severity: lbl(SEVERITY_LABELS, p.severity), status: lbl(POTHOLE_STATUS_LABELS, p.status), source: lbl(POTHOLE_SOURCE_LABELS, p.source),
        ward: ward(p.ward), road: p.road?.name || "", latitude: p.latitude, longitude: p.longitude, confidence: p.confidence ?? "", length: p.sizeLengthM ?? "", width: p.sizeWidthM ?? "",
        detected: day(p.detectedAt), reviewed: day(p.reviewedAt),
      }));
    },
  },
  complaints: {
    title: "Complaints",
    dateLabel: "Date received",
    columns: [["id", "Complaint ID"], ["category", "Type"], ["severity", "Severity"], ["status", "Status"], ["ward", "Ward"], ["road", "Road"], ["description", "Description"], ["reporter", "Reported by"], ["received", "Received"], ["updated", "Last update"]],
    async rows(range) {
      const docs = await Complaint.find(between("createdAt", range)).sort({ createdAt: -1 }).limit(MAX_ROWS + 1).populate("reporter", "name").populate("road", "name").populate("ward", "number name").lean();
      return docs.map((c) => ({
        id: c.complaintId, category: lbl(COMPLAINT_CATEGORY_LABELS, c.category), severity: lbl(SEVERITY_LABELS, c.severity), status: lbl(COMPLAINT_STATUS_LABELS, c.status),
        ward: ward(c.ward), road: c.road?.name || c.roadName || "", description: c.description, reporter: c.reporter?.name || "", received: day(c.createdAt), updated: day(c.updatedAt),
      }));
    },
  },
  tickets: {
    title: "Maintenance tickets",
    dateLabel: "Date opened",
    columns: [["id", "Ticket ID"], ["issue", "Issue"], ["priority", "Priority"], ["status", "Status"], ["ward", "Ward"], ["road", "Road"], ["team", "Team"], ["worker", "Worker"], ["opened", "Opened"], ["due", "Due"], ["finished", "Finished"], ["overdue", "Overdue"], ["cost", "Repair cost (INR)"]],
    async rows(range) {
      const now = new Date();
      const docs = await Ticket.find(between("createdAt", range)).sort({ createdAt: -1 }).limit(MAX_ROWS + 1).populate("road", "name").populate("ward", "number name").populate("assignedTeam", "name").populate("assignedTo", "name").lean();
      return docs.map((t) => ({
        id: t.ticketId, issue: t.issue, priority: lbl(SEVERITY_LABELS, t.priority), status: lbl(TICKET_STATUS_LABELS, t.status), ward: ward(t.ward), road: t.road?.name || "",
        team: t.assignedTeam?.name || "", worker: t.assignedTo?.name || "", opened: day(t.createdAt), due: day(t.dueDate), finished: day(t.completedAt),
        overdue: WORKING.includes(t.status) && t.dueDate && t.dueDate < now ? "Yes" : "No", cost: t.repairCost ?? "",
      }));
    },
  },
  inspections: {
    title: "Inspection drives",
    dateLabel: "Date planned for",
    columns: [["id", "Drive ID"], ["route", "Route"], ["vehicle", "Vehicle"], ["officer", "Officer"], ["status", "Status"], ["scheduled", "Planned for"], ["started", "Started"], ["completed", "Completed"], ["totalKm", "Route km"], ["coveredKm", "Covered km"], ["photos", "Photos"], ["found", "Potholes found"]],
    async rows(range) {
      const docs = await Inspection.find(between("scheduledFor", range)).sort({ scheduledFor: -1 }).limit(MAX_ROWS + 1).populate("vehicle", "vehicleId").populate("officer", "name").lean();
      return docs.map((i) => ({
        id: i.inspectionId, route: i.routeName, vehicle: i.vehicle?.vehicleId || "", officer: i.officer?.name || "", status: lbl(INSPECTION_STATUS_LABELS, i.status),
        scheduled: day(i.scheduledFor), started: day(i.startedAt), completed: day(i.completedAt), totalKm: i.totalKm, coveredKm: i.coveredKm, photos: i.imagesCaptured, found: i.potholesFound,
      }));
    },
  },
};

export async function buildReport({ type, from, to }) {
  await connectDB();
  const def = REPORTS[type];
  const all = await def.rows(rangeOf({ from, to }));
  const truncated = all.length > MAX_ROWS;
  const rows = truncated ? all.slice(0, MAX_ROWS) : all;
  return {
    type,
    title: def.title,
    dateLabel: def.dateLabel,
    columns: def.columns.map(([key, label]) => ({ key, label })),
    rows,
    total: rows.length,
    truncated,
    period: { from: from || null, to: to || null },
    generatedAt: new Date().toISOString(),
  };
}
