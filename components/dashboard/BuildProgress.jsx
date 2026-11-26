import { CheckCircle2, Circle, CircleDot } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { currentStage, getStageStatus, stages } from "@/lib/stages";

// Shows the 18-stage roadmap and how far the project has come.
export default function BuildProgress() {
  const percent = Math.round((currentStage / stages.length) * 100);

  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Build roadmap</h2>
        <Badge tone="brand">
          {currentStage} of {stages.length} stages complete
        </Badge>
      </div>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-surface-muted"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Project build progress"
      >
        <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percent}%` }} />
      </div>

      <ol className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {stages.map((stage) => {
          const status = getStageStatus(stage.number);
          const Icon = status === "done" ? CheckCircle2 : status === "next" ? CircleDot : Circle;
          const iconColor =
            status === "done" ? "text-emerald-500" : status === "next" ? "text-brand" : "text-muted";

          return (
            <li key={stage.number} className="flex items-start gap-3">
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
              <div>
                <p className={`text-sm font-medium ${status === "upcoming" ? "text-muted" : ""}`}>
                  Stage {stage.number}: {stage.title}
                  {status === "next" && <span className="ml-2 text-xs text-brand">Up next</span>}
                </p>
                <p className="text-xs text-muted">{stage.summary}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
