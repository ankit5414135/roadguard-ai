// Every fixed list of values used by the database models, the API validation and the UI.
// Values are stored in MongoDB as short snake_case text ("in_progress"); the LABELS maps turn
// them into what people read ("In Progress"). Keeping them here means a status is spelled
// the same way in the model, the validator and the screen.

export function getLabel(labels, value) {
  return labels[value] || value;
}

// ---- Severity (potholes, complaints, tickets) ----
export const SEVERITIES = ["critical", "high", "medium", "low"];
export const SEVERITY_LABELS = { critical: "Critical", high: "High", medium: "Medium", low: "Low" };

// ---- Potholes ----
// detected  -> found by AI / reported, waiting for an officer to review
// confirmed -> officer accepted it, waiting for a ticket / assignment ("Awaiting Assignment")
// rejected  -> officer decided it is not a real pothole
// assigned / in_progress / repaired follow the maintenance ticket
export const POTHOLE_STATUSES = ["detected", "confirmed", "rejected", "assigned", "in_progress", "repaired"];
export const POTHOLE_STATUS_LABELS = {
  detected: "Pending Review",
  confirmed: "Awaiting Assignment",
  rejected: "Rejected",
  assigned: "Assigned",
  in_progress: "In Progress",
  repaired: "Repaired",
};
export const POTHOLE_SOURCES = ["ai_detection", "citizen_complaint", "manual"];
export const POTHOLE_SOURCE_LABELS = {
  ai_detection: "AI detection",
  citizen_complaint: "Citizen complaint",
  manual: "Manual report",
};

// ---- Complaints ----
export const COMPLAINT_CATEGORIES = [
  "pothole",
  "cracked_road",
  "waterlogging",
  "broken_street",
  "open_manhole",
  "damaged_divider",
  "other",
];
export const COMPLAINT_CATEGORY_LABELS = {
  pothole: "Pothole",
  cracked_road: "Cracked Road",
  waterlogging: "Waterlogging",
  broken_street: "Broken Street",
  open_manhole: "Open Manhole",
  damaged_divider: "Damaged Divider",
  other: "Other",
};

// The workflow from the brief: Submitted -> AI Analysis -> Under Review -> Verified ->
// Assigned -> In Progress -> Resolved -> Closed   (a complaint can also be Rejected)
export const COMPLAINT_STATUSES = [
  "submitted",
  "ai_analysis",
  "under_review",
  "verified",
  "assigned",
  "in_progress",
  "resolved",
  "closed",
  "rejected",
];
export const COMPLAINT_STATUS_LABELS = {
  submitted: "Submitted",
  ai_analysis: "AI Analysis",
  under_review: "Under Review",
  verified: "Verified",
  assigned: "Assigned",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
  rejected: "Rejected",
};

// ---- Maintenance tickets ----
export const TICKET_STATUSES = ["open", "assigned", "in_progress", "on_hold", "resolved", "closed"];
export const TICKET_STATUS_LABELS = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In Progress",
  on_hold: "On Hold",
  resolved: "Resolved",
  closed: "Closed",
};
export const TICKET_PRIORITIES = SEVERITIES;
// How many days a team has to finish a repair, by priority.
export const TICKET_DUE_DAYS = { critical: 2, high: 4, medium: 7, low: 14 };
// Tickets that still need work (an active ticket blocks a second ticket for the same pothole)
export const ACTIVE_TICKET_STATUSES = ["open", "assigned", "in_progress", "on_hold", "resolved"];
export const TICKET_SOURCES = ["ai_detection", "complaint", "manual"];

// ---- Roads, inspections, vehicles ----
export const ROAD_TYPES = ["arterial", "collector", "local"];
export const ROAD_TYPE_LABELS = { arterial: "Arterial", collector: "Collector", local: "Local" };

export const INSPECTION_STATUSES = ["planned", "in_progress", "completed", "cancelled"];
export const INSPECTION_STATUS_LABELS = {
  planned: "Planned",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const VEHICLE_STATUSES = ["available", "active", "maintenance", "offline"];
export const VEHICLE_STATUS_LABELS = {
  available: "Available",
  active: "Active",
  maintenance: "Maintenance",
  offline: "Offline",
};

// ---- Notifications ----
export const NOTIFICATION_TYPES = [
  "critical_pothole",
  "new_complaint",
  "ticket_assigned",
  "ticket_overdue",
  "repair_completed",
  "complaint_resolved",
  "complaint_update",
  "ticket_update",
];

// ---- Road health ----
// A road starts at 100. Every pothole that still needs repair takes points off, by severity.
export const ACTIVE_POTHOLE_STATUSES = ["detected", "confirmed", "assigned", "in_progress"];
export const ROAD_HEALTH_PENALTY = { critical: 12, high: 7, medium: 4, low: 2 };
