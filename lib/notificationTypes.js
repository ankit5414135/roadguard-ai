// What each notification type means, and which ones each role can actually receive.
// Used by the Settings page so people only see choices that matter to them.

import { ROLES } from "./roles.js";

export const NOTIFICATION_TYPE_INFO = {
  new_complaint: { label: "New complaints", description: "A citizen reported a road problem that needs review." },
  critical_pothole: { label: "Critical potholes", description: "A critical pothole was found or confirmed." },
  ticket_assigned: { label: "Tickets assigned to you", description: "A repair ticket was assigned to you or your team." },
  ticket_overdue: { label: "Overdue tickets", description: "A repair ticket passed its due date." },
  ticket_update: { label: "Ticket updates", description: "A ticket you work on changed, for example it was sent back." },
  repair_completed: { label: "Repairs finished", description: "A crew finished a repair and it waits for a check." },
  complaint_update: { label: "Complaint updates", description: "An officer reviewed your complaint." },
  complaint_resolved: { label: "Complaints resolved", description: "The problem you reported was repaired." },
};

const STAFF = ["new_complaint", "critical_pothole", "ticket_overdue", "ticket_update", "repair_completed"];
const TYPES_BY_ROLE = {
  [ROLES.SUPER_ADMIN]: STAFF,
  [ROLES.MUNICIPAL_ADMIN]: STAFF,
  [ROLES.INSPECTION_OFFICER]: STAFF,
  [ROLES.FIELD_WORKER]: ["ticket_assigned", "ticket_overdue", "ticket_update"],
  [ROLES.CITIZEN]: ["complaint_update", "complaint_resolved"],
};

export const typesForRole = (role) => TYPES_BY_ROLE[role] || [];
