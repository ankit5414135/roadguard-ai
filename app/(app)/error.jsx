"use client";

import { TriangleAlert } from "lucide-react";
import Button from "@/components/ui/Button";

// Shown when a page inside the app throws an error. The sidebar and header stay on screen.
export default function AppError({ reset }) {
  return (
    <div className="flex flex-col items-center py-20 text-center">
      <TriangleAlert className="h-10 w-10 text-red-500" aria-hidden="true" />
      <h1 className="mt-4 text-xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        We could not load this page. Check your connection and try again.
      </p>
      <Button className="mt-6" onClick={() => reset()}>
        Try Again
      </Button>
    </div>
  );
}
