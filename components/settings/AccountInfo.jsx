import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { formatDateTime } from "@/lib/format";
import { getRoleLabel } from "@/lib/roles";

// Facts about the account that only an administrator can change.
export default function AccountInfo({ account }) {
  const rows = [
    ["Email", account.email],
    ["Role", <Badge key="r" tone="brand">{getRoleLabel(account.role)}</Badge>],
    ["Status", account.status === "active" ? "Active" : "Disabled"],
    ["Member since", account.createdAt ? formatDateTime(account.createdAt) : "n/a"],
    ["Last sign-in", account.lastLoginAt ? formatDateTime(account.lastLoginAt) : "n/a"],
  ];
  return (
    <Card as="section" id="account" data-testid="account-card">
      <h2 className="font-semibold">Your account</h2>
      <p className="mt-1 text-sm text-muted">Your role and status are set by an administrator.</p>
      <dl className="mt-4 divide-y divide-border text-sm">
        {rows.map(([k, v]) => <div key={k} className="flex items-center justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
      </dl>
    </Card>
  );
}
