"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { useToast } from "@/components/providers/ToastProvider";
import { NOTIFICATION_TYPE_INFO } from "@/lib/notificationTypes";

// Choose which kinds of notification you see. Hidden ones are not deleted, only left out of the bell, the list and the dashboard.
export default function NotificationPreferences({ types, mutedTypes }) {
  const router = useRouter();
  const toast = useToast();
  const [shown, setShown] = useState(() => types.filter((t) => !mutedTypes.includes(t)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saved = types.filter((t) => !mutedTypes.includes(t));
  const changed = shown.length !== saved.length || shown.some((t) => !saved.includes(t));
  const toggle = (t) => setShown((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  async function save() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/me/preferences", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ mutedTypes: types.filter((t) => !shown.includes(t)) }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) setError(data.fieldErrors?.mutedTypes || data.error || "Could not save your choices.");
      else { toast.success("Notification choices saved."); router.refresh(); }
    } catch { setError("Could not reach the server. Check your connection and try again."); }
    setBusy(false);
  }

  return (
    <Card as="section" id="notifications" data-testid="prefs-card">
      <h2 className="font-semibold">Notifications</h2>
      <p className="mt-1 text-sm text-muted">Untick what you do not want to see. Hidden notifications are not deleted: they just stay out of the bell, your list and the dashboard.</p>
      <fieldset className="mt-4">
        <legend className="sr-only">Notification types to show</legend>
        <ul className="space-y-2">
          {types.map((t) => (
            <li key={t}>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 hover:bg-surface-muted">
                <input type="checkbox" checked={shown.includes(t)} onChange={() => toggle(t)} className="mt-0.5 h-4 w-4" data-type={t} />
                <span><span className="block text-sm font-medium">{NOTIFICATION_TYPE_INFO[t].label}</span><span className="block text-xs text-muted">{NOTIFICATION_TYPE_INFO[t].description}</span></span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      {error && <Alert tone="error" className="mt-3">{error}</Alert>}
      <Button className="mt-4" onClick={save} loading={busy} disabled={!changed}>{busy ? "Saving..." : "Save choices"}</Button>
    </Card>
  );
}
