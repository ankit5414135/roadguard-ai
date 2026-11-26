import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

export default async function ReportsLayout({ children }) {
  await requirePermission(PERMISSIONS.REPORTS_VIEW);
  return children;
}
