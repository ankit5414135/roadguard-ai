import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

// Checked in a layout so a denied visitor gets a genuine HTTP 403 (see users/layout.jsx for why).
export default async function MapLayout({ children }) {
  await requirePermission(PERMISSIONS.MAP_VIEW);
  return children;
}
