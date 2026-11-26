import Link from "next/link";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import NotificationList from "@/components/notifications/NotificationList";
import { requireUser } from "@/lib/authz";
import { timeAgo } from "@/lib/format";
import { notificationListSchema } from "@/lib/validators";
import { listNotifications, sweepOverdue } from "@/services/notificationService";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage({ searchParams }) {
  const user = await requireUser();
  const q = await searchParams;
  const parsed = notificationListSchema.safeParse({ filter: q.filter, page: q.page, limit: 15 });
  const { filter, page } = parsed.success ? parsed.data : { filter: "all", page: 1 };
  await sweepOverdue();
  const data = await listNotifications(user, { filter, page, limit: 15 });
  const items = data.items.map((n) => ({ ...n, when: timeAgo(n.createdAt) }));
  const href = (f, p = 1) => `/notifications?${new URLSearchParams({ ...(f === "unread" ? { filter: "unread" } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <PageHeader title="Notifications" description={data.unread ? `You have ${data.unread} unread.` : "You are all caught up."} />
      <nav aria-label="Filter" className="mb-4 flex gap-1 rounded-lg border border-border bg-surface p-1 text-sm sm:w-fit" data-testid="filters">
        {[["all", "All"], ["unread", `Unread (${data.unread})`]].map(([key, label]) => (
          <Link key={key} href={href(key)} aria-current={filter === key ? "page" : undefined} className={`rounded-md px-3 py-1.5 ${filter === key ? "bg-brand text-white dark:text-slate-900" : "text-muted hover:bg-surface-muted"}`}>{label}</Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <Card><p className="text-sm text-muted" data-testid="no-notifications">{filter === "unread" ? "No unread notifications." : "You have no notifications yet."}</p></Card>
      ) : (
        <NotificationList items={items} unread={data.unread} />
      )}
      {data.pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm" data-testid="pager">
          {page > 1 ? <Link href={href(filter, page - 1)} className="font-medium text-brand hover:underline">Newer</Link> : <span />}
          <span className="text-muted">Page {data.page} of {data.pages} · {data.total} notifications</span>
          {page < data.pages ? <Link href={href(filter, page + 1)} className="font-medium text-brand hover:underline">Older</Link> : <span />}
        </nav>
      )}
    </>
  );
}
