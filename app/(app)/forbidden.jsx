import { LogOut, ShieldAlert } from "lucide-react";
import Button from "@/components/ui/Button";
import { logoutAction } from "@/app/actions/auth";
import { getSessionUser } from "@/lib/authz";
import { getRoleLabel } from "@/lib/roles";

export const metadata = { title: "Access denied" };

// Shown (with HTTP status 403) whenever a page calls forbidden(): the user is logged in,
// but their role does not allow this page.
export default async function Forbidden() {
  const { user } = await getSessionUser();

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <ShieldAlert className="h-12 w-12 text-red-500" aria-hidden="true" />
      <p className="mt-4 text-sm font-semibold text-red-600 dark:text-red-400">403</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Access Denied</h1>
      <p className="mt-3 text-sm text-muted">
        {user ? (
          <>
            Your role (<strong className="text-foreground">{getRoleLabel(user.role)}</strong>) does not have
            permission to open this page.
          </>
        ) : (
          "You do not have permission to open this page."
        )}{" "}
        If you believe this is a mistake, ask an administrator to review your access.
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button href="/dashboard">Back to dashboard</Button>
        <form action={logoutAction}>
          <Button type="submit" variant="secondary" className="w-full">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Switch account
          </Button>
        </form>
      </div>
    </div>
  );
}
