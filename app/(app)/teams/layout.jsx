import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

export default async function TeamsLayout({ children }) {
  await requirePermission(PERMISSIONS.TEAMS_VIEW);
  return children;
}
