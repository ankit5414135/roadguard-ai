import { Check, Minus } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { PERMISSION_LABELS, PERMISSIONS, getPermissions } from "@/lib/permissions";
import { getRoleLabel } from "@/lib/roles";

// Shows exactly what the current role may do, straight from the permission table.
export default function AccessSummary({ role }) {
  const allowed = getPermissions(role);
  const everything = Object.values(PERMISSIONS);
  const denied = everything.filter((permission) => !allowed.includes(permission));

  return (
    <Card as="section">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Your access</h2>
        <Badge tone="brand">{getRoleLabel(role)}</Badge>
      </div>
      <p className="mt-1 text-sm text-muted">
        What your role allows. These rules are enforced on the server, not just in the menu.
      </p>

      <h3 className="mt-5 text-sm font-medium">You can</h3>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {allowed.map((permission) => (
          <li key={permission} className="flex items-start gap-2 text-sm">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
            {PERMISSION_LABELS[permission]}
          </li>
        ))}
      </ul>

      {denied.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-medium text-muted">You cannot</h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {denied.map((permission) => (
              <li key={permission} className="flex items-start gap-2 text-sm text-muted">
                <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {PERMISSION_LABELS[permission]}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
