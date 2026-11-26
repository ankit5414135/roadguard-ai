"use client";

import { TriangleAlert } from "lucide-react";
import Button from "@/components/ui/Button";

// Next.js shows this whenever a page throws an unexpected error.
// `reset` re-renders the page so the user can try again.
export default function GlobalError({ reset }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <TriangleAlert className="h-10 w-10 text-red-500" aria-hidden="true" />
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        An unexpected error occurred. You can try again, or return to the home page.
      </p>
      <div className="mt-6 flex gap-3">
        <Button onClick={() => reset()}>Try Again</Button>
        <Button href="/" variant="secondary">
          Go to home
        </Button>
      </div>
    </main>
  );
}
