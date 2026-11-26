import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

export default async function VehiclesLayout({ children }) {
  await requirePermission(PERMISSIONS.VEHICLES_VIEW);
  return children;
}
