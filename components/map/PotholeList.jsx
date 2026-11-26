import Card from "@/components/ui/Card";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatWardNumber } from "@/lib/format";

const LIST_LIMIT = 100;

// The same potholes as the map, as a list (also the way to use the map with a keyboard or a screen reader).
export default function PotholeList({ potholes, selectedId, onSelect }) {
  const shown = potholes.slice(0, LIST_LIMIT);
  return (
    <Card className="p-0!" data-testid="pothole-list">
      <div className="border-b border-border px-5 py-3">
        <h2 className="font-semibold">Potholes on the map</h2>
        {potholes.length > LIST_LIMIT && <p className="text-xs text-muted">Showing the newest {LIST_LIMIT} here. The map shows all of them.</p>}
      </div>
      {potholes.length === 0 ? (
        <p className="p-5 text-sm text-muted">No potholes match these filters.</p>
      ) : (
        <ul className="max-h-96 divide-y divide-border overflow-y-auto">
          {shown.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onSelect(p.id)}
                aria-current={p.id === selectedId ? "true" : undefined}
                data-pothole-id={p.potholeId}
                className={`flex w-full items-center justify-between gap-3 px-5 py-2.5 text-left text-sm hover:bg-surface-muted ${p.id === selectedId ? "bg-brand-soft" : ""}`}
              >
                <span className="min-w-0">
                  <span className="font-medium">{p.potholeId}</span>
                  <span className="block truncate text-xs text-muted">{p.road}{p.wardNumber ? `, ${formatWardNumber(p.wardNumber)}` : ""}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <StatusBadge kind="severity" value={p.severity} />
                  <StatusBadge kind="pothole" value={p.status} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
