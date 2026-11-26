import { MapPin } from "lucide-react";

// onDark = true when the logo sits on the always-dark sidebar.
// Otherwise it follows the current theme.
export default function Logo({ onDark = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white dark:text-slate-900">
        <MapPin className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="leading-tight">
        <p className={`text-sm font-semibold ${onDark ? "text-white" : "text-foreground"}`}>
          RoadGuard <span className={onDark ? "text-teal-400" : "text-brand"}>AI</span>
        </p>
        <p className={`text-[10px] ${onDark ? "text-slate-400" : "text-muted"}`}>
          Municipal Road Intelligence
        </p>
      </div>
    </div>
  );
}
