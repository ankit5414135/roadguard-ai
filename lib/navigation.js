import { BarChart3, Bell, ClipboardList, FileText, LayoutDashboard, Route, Truck, UsersRound, Map, MessageSquareWarning, ScanSearch, Settings, Users } from "lucide-react";
import { can, PERMISSIONS } from "@/lib/permissions";

// RULES:
//  1. An item is added here ONLY when its page really works (no dead links).
//  2. Each item names the permission needed to see it. Hiding a link is only a convenience:
//     the page and API check the same permission on the server.
export const navigationGroups = [
  {
    title: "Main",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, permission: PERMISSIONS.DASHBOARD_VIEW },
      { label: "Road Map", href: "/map", icon: Map, permission: PERMISSIONS.MAP_VIEW },
      { label: "Complaints", href: "/complaints", icon: MessageSquareWarning, permission: PERMISSIONS.COMPLAINTS_VIEW },
      { label: "Tickets", href: "/tickets", icon: ClipboardList, permission: PERMISSIONS.TICKETS_VIEW },
      { label: "Teams", href: "/teams", icon: UsersRound, permission: PERMISSIONS.TEAMS_VIEW },
      { label: "Inspections", href: "/inspections", icon: Route, permission: PERMISSIONS.INSPECTIONS_VIEW },
      { label: "Vehicles", href: "/vehicles", icon: Truck, permission: PERMISSIONS.VEHICLES_VIEW },
      { label: "Analytics", href: "/analytics", icon: BarChart3, permission: PERMISSIONS.ANALYTICS_VIEW },
      { label: "Reports", href: "/reports", icon: FileText, permission: PERMISSIONS.REPORTS_VIEW },
      { label: "AI Detection", href: "/detection", icon: ScanSearch, permission: PERMISSIONS.DETECTION_RUN },
    ],
  },
  {
    title: "Administration",
    items: [{ label: "Users", href: "/users", icon: Users, permission: PERMISSIONS.USERS_VIEW }],
  },
  {
    title: "Personal",
    items: [
      { label: "Notifications", href: "/notifications", icon: Bell, permission: PERMISSIONS.NOTIFICATIONS_VIEW },
      { label: "Settings", href: "/settings", icon: Settings, permission: PERMISSIONS.SETTINGS_VIEW },
    ],
  },
];

// Only the groups and items this role may open. Empty groups are dropped.
export function getNavigationForRole(role) {
  return navigationGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => can(role, item.permission)) }))
    .filter((group) => group.items.length > 0);
}

// Flat list, handy for finding the current page title
export const allNavItems = navigationGroups.flatMap((group) => group.items);
