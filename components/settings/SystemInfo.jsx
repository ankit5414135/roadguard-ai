import Alert from "@/components/ui/Alert";
import Card from "@/components/ui/Card";

// Super Admin only: real facts about this installation.
export default function SystemInfo({ info }) {
  const rows = [
    ["Build stage", `${info.stage} of 18`],
    ["Environment", info.environment],
    ["Database", info.database],
    ["File uploads", info.uploads],
    ["Demo sign-in buttons", info.demoLogin ? "On" : "Off"],
    ["Password reset links shown on screen", info.devResetLinks ? "On (development only)" : "Off"],
    ["Overdue reminder check", `at most every ${info.sweepSeconds} seconds, when someone uses the app`],
  ];
  return (
    <Card as="section" id="system" data-testid="system-card">
      <h2 className="font-semibold">System</h2>
      <p className="mt-1 text-sm text-muted">Only Super Admins see this card.</p>
      {(info.demoLogin && info.environment === "production") || info.devResetLinks ? (
        <Alert tone="info" className="mt-3">{info.devResetLinks ? "Password reset links are shown on screen. Turn DEV_RESET_LINKS off before real use. " : ""}{info.demoLogin && info.environment === "production" ? "Demo sign-in buttons are on in production. Turn DEMO_LOGIN off before real use." : ""}</Alert>
      ) : null}
      <dl className="mt-4 divide-y divide-border text-sm">
        {rows.map(([k, v]) => <div key={k} className="flex items-center justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-medium" data-row={k}>{v}</dd></div>)}
      </dl>
    </Card>
  );
}
