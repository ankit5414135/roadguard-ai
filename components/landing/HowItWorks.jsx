import { Camera, MapPin, ScanSearch, Wrench } from "lucide-react";
import SectionHeading from "./SectionHeading";

const steps = [
  {
    number: "01",
    title: "Capture",
    description: "Road footage is captured by inspection vehicles or uploaded by authorized officers.",
    icon: Camera,
  },
  {
    number: "02",
    title: "Detect",
    description: "AI identifies potholes and road damage and estimates how severe each one is.",
    icon: ScanSearch,
  },
  {
    number: "03",
    title: "Locate",
    description: "Location data is attached to each finding so it appears on the road map.",
    icon: MapPin,
  },
  {
    number: "04",
    title: "Resolve",
    description: "Municipal teams receive maintenance tickets and update progress until repair is verified.",
    icon: Wrench,
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-16 border-y border-border bg-surface py-20">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeading eyebrow="How it works" title="From footage to fixed road in four steps" />

        <ol className="relative grid gap-8 md:grid-cols-4">
          {/* Connecting line behind the icons (desktop only) */}
          <div
            className="absolute left-[12.5%] right-[12.5%] top-7 hidden border-t border-dashed border-border md:block"
            aria-hidden="true"
          />

          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <li key={step.number} className="relative text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border bg-background text-brand">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-4 font-mono text-xs text-muted">{step.number}</p>
                <h3 className="mt-1 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-muted">{step.description}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
