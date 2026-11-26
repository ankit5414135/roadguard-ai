import Badge from "@/components/ui/Badge";
import {
  COMPLAINT_STATUS_LABELS, INSPECTION_STATUS_LABELS, POTHOLE_STATUS_LABELS, SEVERITY_LABELS,
  TICKET_STATUS_LABELS, VEHICLE_STATUS_LABELS, getLabel,
} from "@/lib/constants";

// One badge for every status in the app, so "Critical" or "In Progress" always looks the same.
const kinds = {
  severity: { labels: SEVERITY_LABELS, tone: (v) => v },
  pothole: { labels: POTHOLE_STATUS_LABELS, tone: (v) => ({ repaired: "low", rejected: "neutral", detected: "medium", confirmed: "high" })[v] || "brand" },
  complaint: { labels: COMPLAINT_STATUS_LABELS, tone: (v) => ({ resolved: "low", closed: "low", rejected: "neutral", submitted: "medium", ai_analysis: "medium", under_review: "medium" })[v] || "brand" },
  ticket: { labels: TICKET_STATUS_LABELS, tone: (v) => ({ resolved: "low", closed: "low", on_hold: "high", open: "medium" })[v] || "brand" },
  vehicle: { labels: VEHICLE_STATUS_LABELS, tone: (v) => ({ active: "brand", available: "low", maintenance: "medium", offline: "neutral" })[v] || "neutral" },
  inspection: { labels: INSPECTION_STATUS_LABELS, tone: (v) => ({ in_progress: "brand", completed: "low", planned: "medium" })[v] || "neutral" },
};

export default function StatusBadge({ kind, value, className = "" }) {
  const config = kinds[kind];
  return (
    <Badge tone={config.tone(value)} className={className}>
      {getLabel(config.labels, value)}
    </Badge>
  );
}
