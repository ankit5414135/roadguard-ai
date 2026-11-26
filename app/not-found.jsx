import { SearchX } from "lucide-react";
import Button from "@/components/ui/Button";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <SearchX className="h-10 w-10 text-muted" aria-hidden="true" />
      <p className="mt-4 text-sm font-medium text-brand">404</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        The page you are looking for does not exist or may have been moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Button href="/">Go to home</Button>
        <Button href="/dashboard" variant="secondary">
          Open dashboard
        </Button>
      </div>
    </main>
  );
}
