import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import UserEditor from "@/components/users/UserEditor";
import { requirePermission } from "@/lib/authz";
import { formatDateTime } from "@/lib/format";
import { PERMISSIONS } from "@/lib/permissions";
import { ROLE_LABELS } from "@/lib/roles";
import { getUserDetail } from "@/services/userService";

export const metadata = { title: "User" };

export default async function UserPage({ params, searchParams }) {
  const actor = await requirePermission(PERMISSIONS.USERS_VIEW);
  const { id } = await params;
  const query = await searchParams;
  const detail = await getUserDetail(actor, id);
  if (!detail) notFound(); // also shown for a Super Admin account when you are not one

  const { user, links } = detail;
  return (
    <>
      <Link href="/users" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All users
      </Link>
      <PageHeader
        title={user.name}
        description={user.email}
        actions={<><Badge tone="brand">{ROLE_LABELS[user.role]}</Badge><Badge tone={user.status === "active" ? "low" : "critical"}>{user.status === "active" ? "Active" : "Disabled"}</Badge></>}
      />
      {query.created === "1" && <Alert tone="success" className="mb-4">Account created. Give {user.name} the temporary password you set.</Alert>}
      {detail.self && <Alert tone="info" className="mb-4">This is your own account. You cannot change your own role or status here.</Alert>}
      {!detail.self && !detail.can.edit && <Alert tone="info" className="mb-4">You can look at this account but not change it: it is ranked at or above your own role.</Alert>}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <UserEditor key={`${user.name}-${user.phone}-${user.role}-${user.status}`} user={user} can={detail.can} assignableRoles={detail.assignableRoles} />
        </div>
        <div className="space-y-6 lg:col-span-2">
          <Card data-testid="user-info">
            <h2 className="font-semibold">Account</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div><dt className="text-xs text-muted">Phone</dt><dd>{user.phone || "Not set"}</dd></div>
              <div><dt className="text-xs text-muted">Created</dt><dd>{formatDateTime(user.createdAt)}</dd></div>
              <div><dt className="text-xs text-muted">Last sign-in</dt><dd>{user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never"}</dd></div>
            </dl>
          </Card>
          <Card data-testid="user-links">
            <h2 className="font-semibold">Linked records</h2>
            {links.summary.length === 0 ? <p className="mt-2 text-sm text-muted">No records are linked to this account.</p> : (
              <ul className="mt-3 space-y-2 text-sm">
                {links.teams.map((t) => <li key={t.id}>Team <Link href={`/teams/${t.id}`} className="font-medium text-brand underline-offset-2 hover:underline">{t.name}</Link>{t.leader ? " (leader)" : ""}</li>)}
                {links.openTickets > 0 && <li>{links.openTickets} unfinished repair ticket{links.openTickets === 1 ? "" : "s"}</li>}
                {links.tickets > 0 && <li>{links.tickets} ticket{links.tickets === 1 ? "" : "s"} in total</li>}
                {links.complaints > 0 && <li>{links.complaints} complaint{links.complaints === 1 ? "" : "s"} reported</li>}
                {links.drives > 0 && <li>{links.drives} inspection drive{links.drives === 1 ? "" : "s"}</li>}
                {links.vehicles.length > 0 && <li>Officer of {links.vehicles.join(", ")}</li>}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
