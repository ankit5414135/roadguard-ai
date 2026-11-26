"use client";

import { Printer } from "lucide-react";
import Button from "@/components/ui/Button";

// Opens the browser's print dialog (which can also "Save as PDF"). The menu and filters are hidden when printing.
export default function PrintButton() {
  return <Button variant="secondary" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" /> Print or save as PDF</Button>;
}
