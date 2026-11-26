import { BarChart3, Bot, Map, ScanSearch } from "lucide-react";
import SectionHeading from "./SectionHeading";

const features = [
  {
    title: "AI pothole detection",
    icon: ScanSearch,
    description:
      "Upload images or video and review every detection with its confidence, severity and estimated size before it becomes a ticket.",
    points: [
      "Officers confirm, reject or correct each result",
      "Detection sits behind a service layer, so a real model (YOLO, Roboflow, a Python API) can replace the development service without UI changes",
    ],
  },
  {
    title: "Interactive road map",
    icon: Map,
    description: "See every pothole as a marker on a map and click through to its full record.",
    points: ["Filter by severity, ward, road, status and date", "Marker colour reflects severity"],
  },
  {
    title: "Analytics and reports",
    icon: BarChart3,
    description:
      "Track road health, repair times and team performance, then export reports for municipal reviews.",
    points: ["Ward-wise and team-wise breakdowns", "Time filters from 7 days to 1 year"],
  },
  {
    title: "RoadGuard AI assistant",
    icon: Bot,
    description:
      "A chatbot that answers questions about complaints, tickets and road data, and only shows what your role is allowed to see.",
    points: ["Understands the page you are viewing", "Works without an external API using a built-in rule-based assistant"],
  },
];

export default function Features() {
  return (
    <section id="features" className="scroll-mt-16 py-20">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeading
          eyebrow="Features"
          title="Everything municipal road teams need"
          description="Each capability is delivered stage by stage in this project."
        />

        <div className="grid gap-6 md:grid-cols-2">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="rounded-xl border border-border bg-surface p-6 transition-shadow hover:shadow-md"
              >
                <div className="inline-flex rounded-lg bg-brand-soft p-2.5 text-brand-strong">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm text-muted">{feature.description}</p>
                <ul className="mt-4 space-y-2 text-sm">
                  {feature.points.map((point) => (
                    <li key={point} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
