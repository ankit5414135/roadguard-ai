const boxColors = {
  critical: "border-red-500 bg-red-500/15 text-red-50",
  high: "border-orange-500 bg-orange-500/15",
  medium: "border-amber-400 bg-amber-400/15",
  low: "border-emerald-400 bg-emerald-400/15",
};
const labelColors = { critical: "bg-red-600", high: "bg-orange-600", medium: "bg-amber-600", low: "bg-emerald-600" };

// The photo with a rectangle around each detection. Boxes are positioned in percent of the
// photo, so they stay on the right spot at any screen size. `selected` dims unchecked boxes.
export default function ImageWithBoxes({ src, alt, detections, selected }) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-surface-muted" data-testid="scan-image">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="block h-auto w-full" />
      {detections.map((d, index) => (
        <div
          key={index}
          data-testid={`box-${index}`}
          className={`absolute border-2 ${boxColors[d.severity]} ${selected && !selected.includes(index) ? "opacity-30" : ""}`}
          style={{ left: `${d.box.x}%`, top: `${d.box.y}%`, width: `${d.box.width}%`, height: `${d.box.height}%` }}
        >
          <span className={`absolute -top-6 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium text-white ${labelColors[d.severity]}`}>
            #{index + 1} · {d.confidence}%
          </span>
        </div>
      ))}
    </div>
  );
}
