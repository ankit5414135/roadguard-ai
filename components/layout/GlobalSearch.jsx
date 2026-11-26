"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

// Search box in the header. Type 2 or more characters to see matches; Enter opens the full results page.
// Ctrl+K (or Cmd+K, or "/") jumps into the box. Arrow keys move through the matches.
export default function GlobalSearch() {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [active, setActive] = useState(-1);
  const input = useRef(null);
  const box = useRef(null);
  const seq = useRef(0);

  const flat = data ? data.groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label }))) : [];

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setData(null); setError(""); return; }
    const mine = ++seq.current;
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}&limit=4`)
        .then(async (r) => ({ ok: r.ok, body: await r.json().catch(() => ({})) }))
        .then(({ ok, body }) => { if (mine !== seq.current) return; if (ok) { setData(body); setError(""); setActive(-1); } else setError(body.error || "Search failed."); })
        .catch(() => mine === seq.current && setError("Could not reach the server."));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const onKey = (e) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) { e.preventDefault(); input.current?.focus(); setOpen(true); }
    };
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, []);

  function go(href) { setOpen(false); setQ(""); router.push(href); }
  function submit(e) {
    e.preventDefault();
    const term = q.trim();
    if (active >= 0 && flat[active]) return go(flat[active].href);
    if (term.length >= 2) go(`/search?q=${encodeURIComponent(term)}`);
  }
  function onKeyDown(e) {
    if (e.key === "Escape") { setOpen(false); input.current?.blur(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(flat.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
  }

  const term = q.trim();
  return (
    <div ref={box} className="relative hidden w-full max-w-sm md:block" data-testid="global-search">
      <form onSubmit={submit} role="search" className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown} maxLength={60} type="search" placeholder="Search (Ctrl+K)" aria-label="Search" role="combobox" aria-expanded={open && term.length >= 2} aria-controls={listId} aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined} autoComplete="off" className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm" />
      </form>
      {open && term.length >= 2 && (
        <div id={listId} role="listbox" aria-label="Search results" className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[28rem] overflow-y-auto rounded-xl border border-border bg-surface shadow-xl" data-testid="search-dropdown">
          {error && <p className="px-4 py-3 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
          {!error && data && data.groups.length === 0 && <p className="px-4 py-3 text-sm text-muted" data-testid="search-none">Nothing found for &ldquo;{data.q}&rdquo;.</p>}
          {!error && !data && <p className="px-4 py-3 text-sm text-muted">Searching...</p>}
          {data?.groups.map((g) => (
            <div key={g.key}>
              <p className="bg-surface-muted px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{g.label} ({g.total})</p>
              {g.items.map((i) => {
                const idx = flat.findIndex((f) => f.href === i.href && f.id === i.id);
                return (
                  <a key={g.key + i.id} id={`${listId}-${idx}`} role="option" aria-selected={idx === active} href={i.href} onClick={(e) => { e.preventDefault(); go(i.href); }} className={`block px-4 py-2 hover:bg-surface-muted ${idx === active ? "bg-surface-muted" : ""}`}>
                    <span className="block text-sm font-medium">{i.title}</span>
                    <span className="block truncate text-xs text-muted">{i.subtitle}</span>
                  </a>
                );
              })}
            </div>
          ))}
          {data && data.total > 0 && <a href={`/search?q=${encodeURIComponent(data.q)}`} onClick={(e) => { e.preventDefault(); go(`/search?q=${encodeURIComponent(data.q)}`); }} className="block border-t border-border px-4 py-2.5 text-center text-sm font-medium text-brand hover:bg-surface-muted">See all results</a>}
        </div>
      )}
    </div>
  );
}
