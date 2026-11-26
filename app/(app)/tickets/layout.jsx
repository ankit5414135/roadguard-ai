import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

// Checked in a layout so a denied visitor (a citizen) gets a genuine HTTP 403.
export default async function TicketsLayout({ children }) {
  await requirePermission(PERMISSIONS.TICKETS_VIEW);
  return children;
}
