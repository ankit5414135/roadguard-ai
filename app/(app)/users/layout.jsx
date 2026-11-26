import { requirePermission } from "@/lib/authz";
import { PERMISSIONS } from "@/lib/permissions";

// WHY THE CHECK IS HERE AS WELL AS IN page.jsx:
// loading.jsx makes Next.js start sending the page (the skeleton) immediately. Once it has started,
// the HTTP status is already 200 and can no longer become 403. A layout runs BEFORE that point,
// so denied visitors get a genuine "403 Forbidden" response. page.jsx still checks too (defence in depth).
export default async function UsersLayout({ children }) {
  await requirePermission(PERMISSIONS.USERS_VIEW);
  return children;
}
