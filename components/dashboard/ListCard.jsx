import Card from "@/components/ui/Card";

// A titled list with an empty message. Rows are passed in as <li> children.
export default function ListCard({ title, description, count, emptyText, children, testId }) {
  const hasRows = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <Card data-testid={testId}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {count !== undefined && <span className="text-xs text-muted">{count} total</span>}
      </div>
      {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      {hasRows ? <ul className="mt-3 divide-y divide-border">{children}</ul> : <p className="mt-4 text-sm text-muted">{emptyText}</p>}
    </Card>
  );
}
