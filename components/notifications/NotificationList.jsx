"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, Mail, MailOpen } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";

// The notification centre list. Titles open the page (and mark the notification as read, on the server).
// `when` is worded on the server so the text is the same during hydration.
export default function NotificationList({ items, unread }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function toggle(n) {
    setBusy(n.id); setError("");
    try {
      const r = await fetch(`/api/notifications/${n.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ read: !n.read }) });
      if (!r.ok) throw new Error();
      router.refresh();
    } catch { setError("Could not update that notification."); }
    setBusy("");
  }
  async function readAll() {
    setBusy("all"); setError("");
    try {
      const r = await fetch("/api/notifications/read-all", { method: "POST" });
      if (!r.ok) throw new Error();
      router.refresh();
    } catch { setError("Could not mark them as read."); }
    setBusy("");
  }

  return (
    <div>
      {error && <Alert tone="error" className="mb-3">{error}</Alert>}
      {unread > 0 && (
        <div className="mb-3 flex justify-end"><Button variant="secondary" onClick={readAll} loading={busy === "all"} data-testid="read-all"><CheckCheck className="h-4 w-4" aria-hidden="true" /> Mark all as read ({unread})</Button></div>
      )}
      <ul className="divide-y divide-border rounded-xl border border-border bg-surface" data-testid="notification-list">
        {items.map((n) => (
          <li key={n.id} className={`flex items-start gap-3 p-4 ${n.read ? "" : "bg-brand-soft/40"}`} data-id={n.id} data-read={n.read}>
            <div className="min-w-0 flex-1">
              <a href={n.link ? `/notifications/go/${n.id}` : undefined} className={`block text-sm ${n.read ? "text-muted" : "font-semibold"} ${n.link ? "hover:underline" : ""}`}>{n.title}</a>
              {n.message && <p className="mt-0.5 text-sm text-muted">{n.message}</p>}
              <p className="mt-1 flex items-center gap-2 text-xs text-muted">{n.when} <Badge tone={n.read ? "neutral" : "brand"}>{n.read ? "Read" : "New"}</Badge></p>
            </div>
            <button type="button" onClick={() => toggle(n)} disabled={busy === n.id} aria-label={n.read ? `Mark "${n.title}" as unread` : `Mark "${n.title}" as read`} title={n.read ? "Mark as unread" : "Mark as read"} className="rounded-md p-2 text-muted hover:bg-surface-muted disabled:opacity-50" data-testid="toggle-read">
              {n.read ? <Mail className="h-4 w-4" aria-hidden="true" /> : <MailOpen className="h-4 w-4" aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
