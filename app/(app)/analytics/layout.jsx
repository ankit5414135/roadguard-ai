import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

export default async function AnalyticsLayout({ children }) {
  await requirePermission(PERMISSIONS.ANALYTICS_VIEW);
  return children;
}
