"use client";

import { Search, X } from "lucide-react";
import Card from "@/components/ui/Card";
import { inputClasses } from "@/components/ui/Input";
import { POTHOLE_STATUS_LABELS, SEVERITIES, SEVERITY_LABELS } from "@/lib/constants";
import { formatWardNumber } from "@/lib/format";

const chip = (active) =>
  `rounded-full border px-3 py-1 text-xs font-medium transition-colors ${active ? "border-brand bg-brand-soft text-brand-strong" : "border-border bg-surface text-muted hover:bg-surface-muted"}`;

const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

// The filter bar. It only edits the `filters` object; the parent fetches the matching potholes.
export default function MapFilters({ filters, setFilters, options, statusOptions, hasFilters, onReset }) {
  const set = (patch) => setFilters((current) => ({ ...current, ...patch }));

  return (
    <Card data-testid="map-filters" className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          type="search"
          value={filters.q}
          onChange={(e) => set({ q: e.target.value })}
          placeholder="Find a pothole by ID, e.g. PTH-1031"
          aria-label="Search by pothole ID"
          className={`${inputClasses} pl-9`}
          maxLength={30}
        />
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">Severity</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by severity">
          {SEVERITIES.map((s) => (
            <button key={s} type="button" aria-pressed={filters.severity.includes(s)} onClick={() => set({ severity: toggle(filters.severity, s) })} className={chip(filters.severity.includes(s))}>
              {SEVERITY_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">Status</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
          {statusOptions.map((s) => (
            <button key={s} type="button" aria-pressed={filters.status.includes(s)} onClick={() => set({ status: toggle(filters.status, s) })} className={chip(filters.status.includes(s))}>
              {POTHOLE_STATUS_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs font-medium text-muted">
          Ward
          <select value={filters.ward} onChange={(e) => set({ ward: e.target.value })} className={`${inputClasses} mt-1`}>
            <option value="">All wards</option>
            {options.wards.map((w) => (
              <option key={w.number} value={w.number}>{formatWardNumber(w.number)} · {w.name}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-muted">
          Road
          <select value={filters.road} onChange={(e) => set({ road: e.target.value })} className={`${inputClasses} mt-1`}>
            <option value="">All roads</option>
            {options.roads.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-muted">
          Detected
          <select value={filters.days} onChange={(e) => set({ days: e.target.value })} className={`${inputClasses} mt-1`}>
            <option value="">Any time</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </label>
      </div>

      {hasFilters && (
        <button type="button" onClick={onReset} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand underline-offset-2 hover:underline">
          <X className="h-3.5 w-3.5" aria-hidden="true" /> Reset filters
        </button>
      )}
    </Card>
  );
}
