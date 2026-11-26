// THE single source of truth for "who may do what".
//
// Every page and API asks this file. To change a rule, edit it here and nowhere else.
// It contains no database or server code, so it is also safe to use in the browser
// (for example to hide sidebar links). The browser check is only a convenience:
// the real enforcement happens on the server (see lib/authz.js).
//
// HOW IT GROWS: each stage adds the permissions for the features it builds
// (Stage 6 adds "detection.run", Stage 8 adds the complaint permissions, ...).
// We only list a permission once the feature behind it really exists.

import { ROLES } from "./roles.js";

const { MUNICIPAL_ADMIN, INSPECTION_OFFICER, FIELD_WORKER, CITIZEN } = ROLES;
const EVERYONE = [MUNICIPAL_ADMIN, INSPECTION_OFFICER, FIELD_WORKER, CITIZEN];

// Super Admin is NOT listed in any `roles` array: it automatically gets every permission.
const definitions = [
  { key: "dashboard.view", label: "Open the dashboard", roles: EVERYONE },
  { key: "settings.view", label: "Open settings and edit your own profile, password and preferences", roles: EVERYONE },
  { key: "settings.system", label: "See system information on the Settings page", roles: [] }, // Super Admin only (Super Admin always has every permission)
  { key: "detection.run", label: "Upload road photos for AI pothole detection and save the results", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "data.overview", label: "See database record counts on the dashboard", roles: [MUNICIPAL_ADMIN] },
  { key: "map.view", label: "Open the road map", roles: EVERYONE },
  { key: "potholes.viewPending", label: "See potholes that are not reviewed yet or were rejected", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "potholes.review", label: "Confirm or reject detected potholes", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "complaints.view", label: "Open the complaints page", roles: EVERYONE },
  { key: "complaints.create", label: "Report a road problem (citizens)", roles: [CITIZEN] },
  { key: "complaints.viewAll", label: "See every citizen's complaint, not only your own", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "complaints.review", label: "Verify or reject complaints", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "tickets.view", label: "Open the tickets page (staff see all tickets, field workers see their own and their team's)", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER, FIELD_WORKER] },
  { key: "tickets.viewAll", label: "See every maintenance ticket", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "tickets.create", label: "Open a repair ticket for a confirmed pothole", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "tickets.assign", label: "Assign a ticket to a repair team and worker", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "tickets.work", label: "Do the repair: start, pause, finish and add notes on a ticket assigned to you", roles: [FIELD_WORKER] },
  { key: "tickets.verify", label: "Check a finished repair and close the ticket, or send it back", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "inspections.view", label: "See inspection drives and what they found", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "inspections.manage", label: "Plan inspection drives and run your own (admins can run any)", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "vehicles.view", label: "See the inspection vehicles", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "vehicles.manage", label: "Add vehicles and change their status or officer", roles: [MUNICIPAL_ADMIN] },
  { key: "teams.view", label: "See repair teams (staff see all, field workers see their own team)", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER, FIELD_WORKER] },
  { key: "teams.viewAll", label: "See every repair team and its ticket statistics", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "teams.manage", label: "Create, edit and delete repair teams", roles: [MUNICIPAL_ADMIN] },
  { key: "analytics.view", label: "Open Analytics: trends, wards, teams and road health", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "reports.view", label: "Create reports and download them as CSV or print them", roles: [MUNICIPAL_ADMIN, INSPECTION_OFFICER] },
  { key: "chat.use", label: "Use the RoadGuard assistant (it only answers from data you may see)", roles: EVERYONE },
  { key: "notifications.view", label: "Open your notifications", roles: EVERYONE },
  { key: "search.use", label: "Search records (results only include what your role may see)", roles: EVERYONE },
  { key: "users.view", label: "View the list of users", roles: [MUNICIPAL_ADMIN] },
  { key: "users.manage", label: "Create users and change their details, role, status or password (only accounts ranked below you)", roles: [MUNICIPAL_ADMIN] },
  { key: "users.delete", label: "Delete users that have no records", roles: [] }, // Super Admin only
];

// PERMISSIONS.USERS_VIEW === "users.view". Using the constant instead of a typed string means
// a typo becomes an immediate error instead of a silently-denied permission.
export const PERMISSIONS = Object.fromEntries(
  definitions.map((permission) => [permission.key.toUpperCase().replace(".", "_"), permission.key])
);

export const PERMISSION_LABELS = Object.fromEntries(definitions.map((permission) => [permission.key, permission.label]));

// Which roles hold each permission (Super Admin always included).
const grants = new Map(definitions.map((permission) => [permission.key, new Set([ROLES.SUPER_ADMIN, ...permission.roles])]));

// Does this role have this permission?   can("citizen", PERMISSIONS.USERS_VIEW)  ->  false
export function can(role, permission) {
  const roles = grants.get(permission);
  if (!roles) throw new Error(`Unknown permission: "${permission}"`); // fail loudly on typos
  return roles.has(role); // an unknown role is simply not in any set => no access
}

// Every permission this role holds.
export function getPermissions(role) {
  return definitions.filter((permission) => grants.get(permission.key).has(role)).map((permission) => permission.key);
}

// ---- Role hierarchy ---------------------------------------------------------------------------
// You may only manage accounts ranked BELOW you. Super Admin manages everyone.
// So a Municipal Admin can never touch (or create) a Super Admin or another Municipal Admin.
const RANK = {
  [ROLES.SUPER_ADMIN]: 4,
  [ROLES.MUNICIPAL_ADMIN]: 3,
  [ROLES.INSPECTION_OFFICER]: 2,
  [ROLES.FIELD_WORKER]: 1,
  [ROLES.CITIZEN]: 0,
};

// May `actorRole` change or delete an account whose role is `targetRole`?
export function canManageRole(actorRole, targetRole) {
  if (!can(actorRole, PERMISSIONS.USERS_MANAGE)) return false;
  if (!(targetRole in RANK)) return false;
  return actorRole === ROLES.SUPER_ADMIN || RANK[targetRole] < RANK[actorRole];
}

// Roles that `actorRole` is allowed to give to someone.
export function getAssignableRoles(actorRole) {
  if (!can(actorRole, PERMISSIONS.USERS_MANAGE)) return [];
  return Object.values(ROLES).filter((role) => actorRole === ROLES.SUPER_ADMIN || RANK[role] < RANK[actorRole]);
}
