import { AlertTriangle, Building2, ClipboardList, Database, Bell, MessageSquareWarning, Route, ScanSearch, Truck, Users, UsersRound } from "lucide-react";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";

// Real record counts read from MongoDB. Nothing here is typed in by hand.
const items = [
  { key: "users", label: "Users", icon: Users },
  { key: "potholes", label: "Potholes", icon: AlertTriangle },
  { key: "complaints", label: "Complaints", icon: MessageSquareWarning },
  { key: "tickets", label: "Maintenance tickets", icon: ClipboardList },
  { key: "teams", label: "Repair teams", icon: UsersRound },
  { key: "wards", label: "Wards", icon: Building2 },
  { key: "roads", label: "Roads", icon: Route },
  { key: "vehicles", label: "Vehicles", icon: Truck },
  { key: "inspections", label: "Inspections", icon: Route },
  { key: "scans", label: "Detection scans", icon: ScanSearch },
  { key: "notifications", label: "Notifications", icon: Bell },
];

export default function DataOverview({ counts, hasDemoData }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <Database className="h-5 w-5 text-brand" aria-hidden="true" />
        <h2 className="font-semibold">Database overview</h2>
        {hasDemoData && <Badge tone="brand">Demo data</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted">
        Live record counts from MongoDB.{" "}
        {hasDemoData
          ? "These records were created by the seed script for demonstration. They are not real municipal data."
          : "The database has no demo data. Run npm run seed to add some."}
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.map(({ key, label, icon: Icon }) => (
          <div key={key} className="rounded-lg border border-border p-3">
            <dt className="flex items-center gap-1.5 text-xs text-muted">
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </dt>
            <dd className="mt-1 text-2xl font-semibold" data-testid={`count-${key}`}>
              {counts[key]}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
