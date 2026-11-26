import { requireUser } from "@/lib/authz";
import AppShell from "@/components/layout/AppShell";

// Every page inside the (app) folder gets the sidebar + header.
// middleware.js already blocks logged-out visitors; requireUser() checks again against the DATABASE
// (so a disabled account is thrown out immediately) and returns the user's CURRENT role,
// which the sidebar uses to show only the pages that role may open.
export default async function AppLayout({ children }) {
  const user = await requireUser();
  return <AppShell user={user}>{children}</AppShell>;
}
