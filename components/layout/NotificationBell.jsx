"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";

const MINUTE = 60_000;
const ago = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / MINUTE));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} hour${h === 1 ? "" : "s"} ago` : `${Math.round(h / 24)} days ago`;
};

// The bell in the header: unread count (checked every minute and when you return to the tab) and the latest messages.
export default function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const box = useRef(null);

  const refreshCount = useCallback(() => {
    fetch("/api/notifications/count").then((r) => (r.ok ? r.json() : null)).then((d) => d && setUnread(d.unread)).catch(() => {});
  }, []);
  const loadItems = useCallback(() => {
    setError("");
    fetch("/api/notifications?limit=8").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { setItems(d.items); setUnread(d.unread); }).catch(() => setError("Could not load notifications."));
  }, []);

  useEffect(() => {
    refreshCount();
    const timer = setInterval(refreshCount, MINUTE);
    const onFocus = () => document.visibilityState === "visible" && refreshCount();
    document.addEventListener("visibilitychange", onFocus);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onFocus); };
  }, [refreshCount]);

  useEffect(() => {
    if (!open) return;
    loadItems();
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, loadItems]);

  async function readAll() {
    const r = await fetch("/api/notifications/read-all", { method: "POST" });
    if (r.ok) { setUnread(0); setItems((list) => list && list.map((n) => ({ ...n, read: true }))); }
  }

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} data-testid="bell" className="relative rounded-lg p-2 text-muted hover:bg-surface-muted">
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unread > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white" data-testid="bell-count">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <div role="region" aria-label="Latest notifications" className="fixed inset-x-2 top-16 z-50 rounded-xl border border-border bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96" data-testid="bell-panel">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <h2 className="text-sm font-semibold">Notifications</h2>
            <button type="button" onClick={readAll} disabled={unread === 0} className="text-xs font-medium text-brand hover:underline disabled:text-muted disabled:no-underline">Mark all as read</button>
          </div>
          <ul className="max-h-96 overflow-y-auto" data-testid="bell-list">
            {items === null && !error && <li className="px-4 py-6 text-center text-sm text-muted">Loading...</li>}
            {error && <li className="px-4 py-6 text-center text-sm text-red-600 dark:text-red-400" role="alert">{error}</li>}
            {items?.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">You have no notifications.</li>}
            {items?.map((n) => (
              <li key={n.id} className="border-b border-border last:border-0">
                {/* a plain link: it marks the notification as read on the server, then opens the page */}
                <a href={`/notifications/go/${n.id}`} className={`block px-4 py-2.5 hover:bg-surface-muted ${n.read ? "" : "bg-brand-soft/40"}`} data-unread={!n.read}>
                  <span className={`block text-sm ${n.read ? "text-muted" : "font-medium"}`}>{n.title}</span>
                  {n.message && <span className="block truncate text-xs text-muted">{n.message}</span>}
                  <span className="block text-xs text-muted">{ago(n.createdAt)}</span>
                </a>
              </li>
            ))}
          </ul>
          <div className="border-t border-border px-4 py-2.5 text-center"><Link href="/notifications" onClick={() => setOpen(false)} className="text-sm font-medium text-brand hover:underline">See all notifications</Link></div>
        </div>
      )}
    </div>
  );
}
