import Card from "@/components/ui/Card";

// Small column chart (no chart library needed). Each column prints its number above it.
export default function TrendColumns({ title, description, items }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  const total = items.reduce((a, item) => a + item.value, 0);

  return (
    <Card>
      <h2 className="font-semibold">{title}</h2>
      {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      {total === 0 ? (
        <p className="mt-4 text-sm text-muted">No records in this period.</p>
      ) : (
        <div className="mt-4 flex h-40 items-end gap-3">
          {items.map((item) => (
            <div key={item.label} className="flex h-full flex-1 flex-col justify-end text-center">
              <span className="text-xs font-medium tabular-nums">{item.value}</span>
              <div className="mt-1 w-full rounded-t-md bg-brand" style={{ height: `${Math.max(2, (item.value / max) * 100)}%` }} aria-hidden="true" />
              <span className="mt-1.5 text-xs text-muted">{item.label}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
