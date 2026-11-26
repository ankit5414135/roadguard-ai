import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

export default async function NewInspectionLayout({ children }) {
  await requirePermission(PERMISSIONS.INSPECTIONS_MANAGE);
  return children;
}
