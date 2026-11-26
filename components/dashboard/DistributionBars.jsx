import Card from "@/components/ui/Card";

const barColors = {
  critical: "bg-red-500", high: "bg-orange-500", medium: "bg-amber-500", low: "bg-emerald-500", brand: "bg-brand",
};

// Horizontal bars: each row is label, a bar sized against the largest value, and the number itself.
// The number is always printed, so the colour is never the only way to read it.
export default function DistributionBars({ title, description, items, emptyText = "Nothing to show yet." }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  const total = items.reduce((a, item) => a + item.value, 0);

  return (
    <Card>
      <h2 className="font-semibold">{title}</h2>
      {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      {total === 0 ? (
        <p className="mt-4 text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.label}>
              <div className="flex items-baseline justify-between text-sm">
                <span>{item.label}</span>
                <span className="font-medium tabular-nums">{item.value}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
                <div className={`h-full rounded-full ${barColors[item.tone || "brand"]}`} style={{ width: `${(item.value / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
