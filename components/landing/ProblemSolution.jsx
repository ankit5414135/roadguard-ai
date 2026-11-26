import { CheckCircle2, XCircle } from "lucide-react";
import SectionHeading from "./SectionHeading";

const problems = [
  "Potholes are found by chance: a complaint call, a social media post, or an accident.",
  "Manual road surveys are slow, so damage grows before anyone records it.",
  "Complaints, inspections and repairs live in different registers with no shared view.",
  "Citizens cannot see whether their report was ever acted on.",
];

const solutions = [
  "Inspection vehicles and officers upload footage, and AI flags road damage automatically.",
  "Every detection gets a severity level, a location and a record that can be reviewed.",
  "Records become maintenance tickets assigned to municipal teams, with a full status history.",
  "Citizens track their own complaints from submission to resolution.",
];

function PointList({ items, icon: Icon, iconClass }) {
  return (
    <ul className="mt-5 space-y-3">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-sm">
          <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconClass}`} aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ProblemSolution() {
  return (
    <section id="problem" className="scroll-mt-16 py-20">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeading
          eyebrow="The problem and the solution"
          title="Road maintenance should not depend on luck"
          description="Most road repair is reactive. RoadGuard AI connects detection, reporting and repair into one accountable workflow."
        />

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-6">
            <h3 className="text-lg font-semibold">Today</h3>
            <PointList items={problems} icon={XCircle} iconClass="text-red-500" />
          </div>
          <div className="rounded-xl border border-brand/40 bg-surface p-6">
            <h3 className="text-lg font-semibold">With RoadGuard AI</h3>
            <PointList items={solutions} icon={CheckCircle2} iconClass="text-brand" />
          </div>
        </div>
      </div>
    </section>
  );
}
