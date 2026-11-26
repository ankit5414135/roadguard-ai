import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

// Only citizens file complaints (staff review them), so everyone else gets a real 403 here.
export default async function NewComplaintLayout({ children }) {
  await requirePermission(PERMISSIONS.COMPLAINTS_CREATE);
  return children;
}
