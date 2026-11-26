import SectionHeading from "./SectionHeading";

// These describe the PROJECT itself, so every number is a real fact, not demo data.
const stats = [
  { value: "5", label: "User roles with role-based access" },
  { value: "11", label: "Database models" },
  { value: "10", label: "Steps in the repair workflow" },
  { value: "18", label: "Build stages, each fully working" },
];

export default function PlatformStats() {
  return (
    <section className="py-20" aria-label="Platform at a glance">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeading eyebrow="Platform at a glance" title="Built like a real product" />

        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border border-border bg-surface p-6 text-center">
              <dt className="sr-only">{stat.label}</dt>
              <dd className="text-4xl font-semibold text-brand">{stat.value}</dd>
              <p className="mt-2 text-sm text-muted" aria-hidden="true">
                {stat.label}
              </p>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
