// Horizontal bars made of plain boxes: label, bar, number. The number is always printed, so the bar is only a hint.
export default function BarList({ rows, empty = "Nothing to show for this period.", testId }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.every((r) => r.value === 0)) return <p className="text-sm text-muted" data-testid={testId}>{empty}</p>;
  return (
    <ul className="space-y-2.5" data-testid={testId}>
      {rows.map((r) => (
        <li key={r.key || r.label} className="text-sm" data-key={r.key || r.label}>
          <div className="flex items-baseline justify-between gap-3">
            <span>{r.label}</span>
            <span className="font-semibold tabular-nums" data-value>{r.value}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-surface-muted" aria-hidden="true">
            <div className="h-2 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color || "#2563eb" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
