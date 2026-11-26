import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import UserForm from "@/components/users/UserForm";
import { requireUser } from "@/lib/authz";
import { getAssignableRoles } from "@/lib/permissions";

export const metadata = { title: "Add user" };

export default async function NewUserPage() {
  const user = await requireUser();
  return (
    <>
      <Link href="/users" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All users
      </Link>
      <PageHeader title="Add a user" description="Create a staff or citizen account. The person signs in with the email and the temporary password you set." />
      <UserForm roles={getAssignableRoles(user.role)} />
    </>
  );
}
