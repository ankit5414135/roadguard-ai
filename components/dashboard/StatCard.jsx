import Card from "@/components/ui/Card";

const tones = {
  default: "text-brand",
  critical: "text-red-600 dark:text-red-400",
  warning: "text-amber-600 dark:text-amber-400",
  good: "text-emerald-600 dark:text-emerald-400",
};

// One number with a label. `value` is always computed from the database by the caller.
export default function StatCard({ label, value, hint, icon: Icon, tone = "default", testId }) {
  return (
    <Card className="p-4!">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">{label}</p>
        {Icon && <Icon className={`h-4 w-4 shrink-0 ${tones[tone]}`} aria-hidden="true" />}
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight" data-testid={testId}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}
