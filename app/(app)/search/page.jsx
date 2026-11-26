import Link from "next/link";
import { Search } from "lucide-react";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import { requireUser } from "@/lib/authz";
import { searchSchema } from "@/lib/validators";
import { search } from "@/services/searchService";

export const metadata = { title: "Search" };

// A plain GET form: works without JavaScript and on phones, and the search is in the URL.
export default async function SearchPage({ searchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const raw = Array.isArray(params.q) ? params.q[0] : params.q;
  const parsed = raw !== undefined ? searchSchema.safeParse({ q: raw, limit: 20 }) : null;
  const result = parsed?.success ? await search(user, parsed.data.q, 20) : null;
  const error = parsed && !parsed.success ? parsed.error.issues[0]?.message : "";

  return (
    <>
      <PageHeader title="Search" description="Complaints, tickets, potholes, roads and wards, and more where your role allows." />
      <form method="get" role="search" className="mb-6 flex max-w-xl gap-2" data-testid="search-form">
        <label className="sr-only" htmlFor="q">Search</label>
        <input id="q" name="q" type="search" defaultValue={raw || ""} maxLength={60} placeholder="Try a road name, TKT-3001, a ward..." className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm" />
        <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-strong dark:text-slate-900"><Search className="h-4 w-4" aria-hidden="true" /> Search</button>
      </form>
      {error && <p className="mb-4 text-sm text-red-600 dark:text-red-400" role="alert" data-testid="search-error">{error}</p>}
      {raw === undefined && <Card><p className="text-sm text-muted" data-testid="search-intro">Type at least 2 characters. Results only include records your role may see.</p></Card>}
      {result && result.total === 0 && <Card><p className="text-sm text-muted" data-testid="search-none">Nothing found for &ldquo;{result.q}&rdquo;.</p></Card>}
      {result && result.total > 0 && (
        <div className="space-y-6" data-testid="search-results">
          {result.groups.map((g) => (
            <section key={g.key} aria-label={g.label} data-group={g.key}>
              <h2 className="mb-2 text-sm font-semibold">{g.label} <span className="font-normal text-muted">({g.total}{g.total > g.items.length ? `, showing ${g.items.length}` : ""})</span></h2>
              <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
                {g.items.map((i) => (
                  <li key={g.key + i.id}><Link href={i.href} className="block px-4 py-3 hover:bg-surface-muted"><span className="block text-sm font-medium">{i.title}</span><span className="block text-xs text-muted">{i.subtitle}</span></Link></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
