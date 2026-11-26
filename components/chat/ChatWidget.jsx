"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, Send, Trash2, X } from "lucide-react";

// The floating assistant. The answers come from /api/chat, which only uses data this person may see.
export default function ChatWidget({ firstName }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // History is fetched the first time the panel opens
  useEffect(() => {
    if (!open || loaded) return;
    setLoaded(true);
    fetch("/api/chat")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { setMessages(d.messages || []); setSuggestions(d.suggestions || []); })
      .catch(() => setError("Could not load the earlier conversation."));
  }, [open, loaded]);

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; }, [messages, busy, open]);

  async function send(raw) {
    const message = (raw ?? text).trim();
    if (!message || busy) return;
    setText("");
    setError("");
    setMessages((m) => [...m, { role: "user", content: message, links: [] }]);
    setBusy(true);
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message, page: pathname + (typeof window !== "undefined" ? window.location.search : "") }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) setError(data.fieldErrors?.message || data.error || "The assistant could not answer.");
      else { setMessages((m) => [...m, data.reply]); if (data.suggestions) setSuggestions(data.suggestions); }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  async function clear() {
    setError("");
    try {
      const response = await fetch("/api/chat", { method: "DELETE" });
      if (!response.ok) throw new Error();
      setMessages([]);
    } catch { setError("Could not clear the conversation."); }
  }

  const closeOnSmall = () => { if (window.innerWidth < 640) setOpen(false); };

  return (
    <div className="print:hidden" data-testid="chat-widget">
      {open && (
        <section role="dialog" aria-label="RoadGuard assistant" onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="fixed bottom-20 right-4 z-[2000] flex h-[min(34rem,calc(100vh-7rem))] w-[calc(100vw-2rem)] flex-col rounded-2xl border border-border bg-surface shadow-xl sm:w-96">
          <header className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">RoadGuard assistant</h2>
              <p className="text-xs text-muted">Rule-based, not a general AI. It reads your RoadGuard data and only shows what your role may see.</p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button type="button" onClick={clear} disabled={messages.length === 0} aria-label="Clear conversation" title="Clear conversation" className="rounded-md p-1.5 text-muted hover:bg-surface-muted disabled:opacity-40"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close assistant" className="rounded-md p-1.5 text-muted hover:bg-surface-muted"><X className="h-4 w-4" aria-hidden="true" /></button>
            </div>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite" data-testid="chat-messages">
            <div className="max-w-[90%] rounded-2xl rounded-tl-sm bg-surface-muted px-3 py-2 text-sm">Hi {firstName}. Ask me about your work, or give me an id like TKT-3001.</div>
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex"} data-role={m.role}>
                <div className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm ${m.role === "user" ? "rounded-tr-sm bg-brand text-white dark:text-slate-900" : "rounded-tl-sm bg-surface-muted"}`}>
                  <p className="whitespace-pre-wrap break-words">{m.content}</p>
                  {m.links?.length > 0 && (
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {m.links.map((l) => <Link key={l.href + l.label} href={l.href} onClick={closeOnSmall} className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-brand hover:bg-surface-muted">{l.label}</Link>)}
                    </p>
                  )}
                </div>
              </div>
            ))}
            {busy && <div className="flex"><div className="rounded-2xl rounded-tl-sm bg-surface-muted px-3 py-2 text-sm text-muted" data-testid="chat-busy">Looking that up...</div></div>}
            {error && <p className="text-xs text-red-600 dark:text-red-400" role="alert">{error}</p>}
          </div>

          {suggestions.length > 0 && (
            <ul className="flex gap-1.5 overflow-x-auto px-4 pb-2" data-testid="chat-suggestions">
              {suggestions.map((s) => <li key={s} className="shrink-0"><button type="button" onClick={() => send(s)} disabled={busy} className="rounded-full border border-border px-2.5 py-1 text-xs hover:bg-surface-muted disabled:opacity-50">{s}</button></li>)}
            </ul>
          )}

          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2 border-t border-border p-3">
            <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Ask a question" aria-label="Your question" className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm" />
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand text-white disabled:opacity-50 dark:text-slate-900"><Send className="h-4 w-4" aria-hidden="true" /></button>
          </form>
        </section>
      )}
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "Close assistant" : "Open assistant"} data-testid="chat-toggle" className="fixed bottom-4 right-4 z-[2000] inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand text-white shadow-lg hover:bg-brand-strong dark:text-slate-900">
        {open ? <X className="h-5 w-5" aria-hidden="true" /> : <MessageCircle className="h-5 w-5" aria-hidden="true" />}
      </button>
    </div>
  );
}
