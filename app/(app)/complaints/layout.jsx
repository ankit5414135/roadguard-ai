import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

// Checked in a layout so a denied visitor gets a genuine HTTP 403 (see users/layout.jsx for why).
export default async function ComplaintsLayout({ children }) {
  await requirePermission(PERMISSIONS.COMPLAINTS_VIEW);
  return children;
}
