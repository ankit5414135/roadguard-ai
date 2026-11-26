import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

export default async function NewUserLayout({ children }) {
  await requirePermission(PERMISSIONS.USERS_MANAGE);
  return children;
}
