import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

// Only admins create and edit teams: everyone else gets a real 403.
export default async function TeamManageLayout({ children }) {
  await requirePermission(PERMISSIONS.TEAMS_MANAGE);
  return children;
}
