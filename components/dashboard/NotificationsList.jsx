import Link from "next/link";
import { Bell } from "lucide-react";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import { timeAgo } from "@/lib/format";

// The user's latest notifications. Each one is a plain link that marks it as read and opens the page it is about.
export default function NotificationsList({ unread, latest }) {
  return (
    <Card data-testid="notifications-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Bell className="h-4 w-4 text-brand" aria-hidden="true" />
          Notifications
        </h2>
        {unread > 0 && <Badge tone="brand">{unread} unread</Badge>}
      </div>
      {latest.length === 0 ? (
        <p className="mt-4 text-sm text-muted">You have no notifications.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {latest.map((n) => (
            <li key={String(n._id)}>
              <a href={`/notifications/go/${n._id}`} className="block rounded-md py-2.5 hover:bg-surface-muted">
                <span className={`block text-sm ${n.read ? "text-muted" : "font-medium"}`}>{n.title}</span>
                {n.message && <span className="block text-xs text-muted">{n.message}</span>}
                <span className="mt-0.5 block text-xs text-muted">{timeAgo(n.createdAt)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <Link href="/notifications" className="mt-3 inline-block text-sm font-medium text-brand underline-offset-2 hover:underline">See all notifications</Link>
    </Card>
  );
}
