// A small line chart drawn as SVG on the server (no chart library, nothing to hydrate).
// Every chart also offers its numbers as a table, so nothing depends on reading colours or pixels.

const W = 640, H = 240, PAD = { l: 36, r: 12, t: 12, b: 28 };
const COLORS = ["#2563eb", "#d97706", "#059669"]; // blue, amber, green: distinguishable for common colour blindness

function niceMax(max) {
  if (max <= 4) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  return Math.ceil(max / step) * step;
}

export default function LineChart({ labels, series, title }) {
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const x = (i) => PAD.l + (labels.length === 1 ? (W - PAD.l - PAD.r) / 2 : (i * (W - PAD.l - PAD.r)) / (labels.length - 1));
  const y = (v) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
  const every = Math.max(1, Math.ceil(labels.length / 7));

  return (
    <div data-testid="line-chart">
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {series.map((s, i) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[i] }} aria-hidden="true" />
            {s.name}: <span className="font-semibold">{s.values.reduce((a, b) => a + b, 0)}</span>
          </li>
        ))}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
        <title>{title}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity="0.12" />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="currentColor" fillOpacity="0.6">{t}</text>
          </g>
        ))}
        {labels.map((l, i) => i % every === 0 && (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="currentColor" fillOpacity="0.6">{l}</text>
        ))}
        {series.map((s, si) => (
          <g key={s.key}>
            <polyline fill="none" stroke={COLORS[si]} strokeWidth="2" strokeLinejoin="round" points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
            {labels.length <= 31 && s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.5" fill={COLORS[si]}><title>{`${s.name}, ${labels[i]}: ${v}`}</title></circle>)}
          </g>
        ))}
      </svg>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted hover:text-foreground">View as table</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead><tr className="text-muted"><th className="py-1 pr-3 font-medium">From</th>{series.map((s) => <th key={s.key} className="py-1 pr-3 font-medium">{s.name}</th>)}</tr></thead>
            <tbody>{labels.map((l, i) => <tr key={i} className="border-t border-border"><td className="py-1 pr-3">{l}</td>{series.map((s) => <td key={s.key} className="py-1 pr-3">{s.values[i]}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
