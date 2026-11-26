import { ArrowRight } from "lucide-react";
import SectionHeading from "./SectionHeading";

const workflow = [
  "Road footage",
  "AI detection",
  "Severity analysis",
  "Location",
  "Detection record",
  "Maintenance ticket",
  "Municipal team",
  "Repair",
  "Verification",
  "Resolved",
];

const roles = [
  { name: "Super Admin", description: "Full control of users, teams, wards, roads and settings." },
  { name: "Municipal Admin", description: "Manages potholes, complaints, tickets, teams and reports." },
  { name: "Inspection Officer", description: "Uploads footage, reviews AI results and creates tickets." },
  { name: "Field Worker", description: "Works assigned tickets and submits repair proof." },
  { name: "Citizen", description: "Reports road problems and tracks their own complaints." },
];

export default function Workflow() {
  return (
    <section id="workflow" className="scroll-mt-16 border-t border-border bg-surface py-20">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeading
          eyebrow="Municipal workflow"
          title="One connected workflow, five role-based workspaces"
          description="Every finding follows the same path, and every status change is recorded."
        />

        <ol className="flex flex-wrap items-center justify-center gap-2">
          {workflow.map((step, index) => (
            <li key={step} className="flex items-center gap-2">
              <span className="rounded-full border border-border bg-background px-4 py-1.5 text-sm font-medium">
                <span className="mr-2 font-mono text-xs text-brand">{index + 1}</span>
                {step}
              </span>
              {index < workflow.length - 1 && (
                <ArrowRight className="h-4 w-4 text-muted" aria-hidden="true" />
              )}
            </li>
          ))}
        </ol>

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {roles.map((role) => (
            <div key={role.name} className="rounded-xl border border-border bg-background p-4">
              <h3 className="text-sm font-semibold">{role.name}</h3>
              <p className="mt-2 text-xs text-muted">{role.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
