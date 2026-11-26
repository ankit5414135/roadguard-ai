// Shown automatically while the Users page loads its data.
export default function UsersLoading() {
  return (
    <div role="status" aria-label="Loading users" className="animate-pulse">
      <div className="mb-6 h-8 w-40 rounded bg-surface-muted" />
      <div className="rounded-xl border border-border bg-surface">
        <div className="h-16 border-b border-border" />
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="flex gap-4 border-b border-border p-4 last:border-0">
            <div className="h-4 w-1/4 rounded bg-surface-muted" />
            <div className="h-4 w-1/3 rounded bg-surface-muted" />
            <div className="h-4 w-1/6 rounded bg-surface-muted" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading...</span>
    </div>
  );
}
