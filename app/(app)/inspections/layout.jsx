import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

// Checked in a layout so a denied visitor gets a genuine HTTP 403.
export default async function InspectionsLayout({ children }) {
  await requirePermission(PERMISSIONS.INSPECTIONS_VIEW);
  return children;
}
