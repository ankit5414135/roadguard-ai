// Fixed formatting (English, UTC) so the server and the browser always print the same text.
// Locale-dependent formatting can differ between them and cause React "hydration" warnings.
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

export function formatDate(value) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Never" : dateFormatter.format(date);
}

// 8 -> "Ward 08"
export function formatWardNumber(number) {
  return `Ward ${String(number).padStart(2, "0")}`;
}

// 18000 -> "₹18,000"  (Indian digit grouping: 1,25,000)
const rupeeFormatter = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export function formatRupees(value) {
  return rupeeFormatter.format(value || 0);
}

// "3 hours ago", "2 days ago". Used on server-rendered pages only.
export function timeAgo(value, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const minutes = Math.round((now - date) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} days ago`;
}

// For deadlines: "due in 2 days", "overdue by 3 days"
export function dueLabel(value, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const hours = Math.round((date - now) / HOUR_MS);
  const abs = Math.abs(hours);
  const text = abs < 48 ? `${abs} hour${abs === 1 ? "" : "s"}` : `${Math.round(abs / 24)} days`;
  return hours < 0 ? `overdue by ${text}` : `due in ${text}`;
}
const HOUR_MS = 3600e3;

// "Nov 1, 2026, 14:03 UTC" (fixed locale and zone, like formatDate)
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });
export function formatDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : `${dateTimeFormatter.format(date)} UTC`;
}
