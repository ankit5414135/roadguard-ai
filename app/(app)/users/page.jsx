import { Plus } from "lucide-react";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";
import UsersTable from "@/components/users/UsersTable";
import { requirePermission } from "@/lib/authz";
import { can, PERMISSIONS } from "@/lib/permissions";
import { listUsers } from "@/services/userService";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  // Citizens, field workers and officers get the 403 page here. Admins continue.
  const currentUser = await requirePermission(PERMISSIONS.USERS_VIEW);
  const users = await listUsers(currentUser);

  return (
    <>
      <PageHeader
        title="Users"
        description="Accounts that can sign in to RoadGuard AI."
        actions={can(currentUser.role, PERMISSIONS.USERS_MANAGE) && <Button href="/users/new"><Plus className="h-4 w-4" aria-hidden="true" /> Add user</Button>}
      />
      <UsersTable users={users} currentUserId={currentUser.id} />
    </>
  );
}
