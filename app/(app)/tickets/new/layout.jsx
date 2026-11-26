import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

// Only officers and admins open tickets, so field workers get a real 403 here.
export default async function NewTicketLayout({ children }) {
  await requirePermission(PERMISSIONS.TICKETS_CREATE);
  return children;
}
