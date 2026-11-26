"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Info } from "lucide-react";
import Alert from "@/components/ui/Alert";
import LeafletMap from "@/components/map/LeafletMap";
import MapFilters from "@/components/map/MapFilters";
import PotholeDetail from "@/components/map/PotholeDetail";
import PotholeList from "@/components/map/PotholeList";
import { SEVERITIES, SEVERITY_LABELS } from "@/lib/constants";

const SEVERITY_DOT = { critical: "bg-red-600", high: "bg-orange-600", medium: "bg-amber-500", low: "bg-green-600" };

function toQuery(filters) {
  const params = new URLSearchParams();
  if (filters.severity.length) params.set("severity", filters.severity.join(","));
  if (filters.status.length) params.set("status", filters.status.join(","));
  if (filters.ward) params.set("ward", filters.ward);
  if (filters.road) params.set("road", filters.road);
  if (filters.days) params.set("days", filters.days);
  if (filters.q.trim()) params.set("q", filters.q.trim());
  return params.toString();
}

// The whole map screen: filters, the map, the list and the detail panel.
export default function RoadMap({ options, statusOptions, initialFilters, focusPotholeId }) {
  const [filters, setFilters] = useState(initialFilters);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [focusError, setFocusError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [focus, setFocus] = useState(null); // { id, n }: ask the map to zoom to a pothole
  const [pinned, setPinned] = useState(null); // a pothole opened from a link, even if the filters hide it
  const [tilesFailed, setTilesFailed] = useState(false);
  const [fitSignal, setFitSignal] = useState(0);
  const [reload, setReload] = useState(0);
  const keepView = useRef(false); // after confirming/rejecting, refresh the data but do not move the map

  const query = useMemo(() => toQuery(filters), [filters]);
  const hasFilters = query !== "";

  // Load the potholes that match the filters (after a short pause while typing) and keep the URL in sync
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/map/potholes${query ? `?${query}` : ""}`, { signal: controller.signal });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || "Could not load the potholes.");
        setData(body);
        setError("");
        if (keepView.current) keepView.current = false;
        else setFitSignal((n) => n + 1);
      } catch (err) {
        if (err.name !== "AbortError") setError(err.message);
      }
      if (!controller.signal.aborted) setLoading(false);
    }, 250);
    const url = new URLSearchParams(query);
    if (focusPotholeId) url.set("pothole", focusPotholeId); // keep a shared link working after a reload
    window.history.replaceState(null, "", `/map${url.toString() ? `?${url}` : ""}`);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, reload]);

  // A link such as /map?pothole=PTH-1031 opens that pothole
  useEffect(() => {
    if (!focusPotholeId) return;
    (async () => {
      const response = await fetch(`/api/map/potholes?q=${encodeURIComponent(focusPotholeId)}`);
      const body = await response.json().catch(() => ({}));
      const found = body.potholes?.find((p) => p.potholeId === focusPotholeId);
      if (found) {
        setPinned(found);
        setSelectedId(found.id);
        setFocus({ id: found.id, n: 1 });
      } else {
        setFocusError(`${focusPotholeId} was not found, or you may not view it.`);
      }
    })();
  }, [focusPotholeId]);

  const potholes = useMemo(() => {
    const list = data?.potholes || [];
    return pinned && !list.some((p) => p.id === pinned.id) ? [pinned, ...list] : list;
  }, [data, pinned]);

  const chooseFromList = useCallback((id) => {
    setSelectedId(id);
    setFocus((current) => ({ id, n: (current?.n || 0) + 1 }));
  }, []);

  const selected = potholes.find((p) => p.id === selectedId) || null;
  const afterReview = useCallback(() => {
    setPinned(null);
    keepView.current = true;
    setReload((n) => n + 1);
  }, []);

  return (
    <div className="space-y-4">
      <MapFilters
        filters={filters}
        setFilters={setFilters}
        options={options}
        statusOptions={statusOptions}
        hasFilters={hasFilters}
        onReset={() => setFilters({ severity: [], status: [], ward: "", road: "", days: "", q: "" })}
      />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm" aria-live="polite" data-testid="map-summary">
        {data ? (
          <>
            <span className="font-medium" data-testid="map-total">{data.total} pothole{data.total === 1 ? "" : "s"}</span>
            {SEVERITIES.map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5 text-muted">
                <span className={`h-2.5 w-2.5 rounded-full ${SEVERITY_DOT[s]}`} aria-hidden="true" />
                {SEVERITY_LABELS[s]} {data.bySeverity[s] || 0}
              </span>
            ))}
            {data.truncated && <span className="text-xs text-muted">Showing the newest {data.potholes.length} on the map.</span>}
          </>
        ) : (
          <span className="text-muted">Loading potholes...</span>
        )}
        {loading && data && <span className="text-xs text-muted">Updating...</span>}
      </div>

      {(error || focusError) && <Alert tone="error">{error || focusError}</Alert>}
      {tilesFailed && (
        <Alert tone="info">
          <span className="inline-flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span data-testid="tiles-notice">The map background could not be loaded (check your internet connection). The pothole markers are still accurate.</span>
          </span>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-[60vh] min-h-[420px] lg:col-span-2 lg:h-[70vh]">
          <LeafletMap
            markers={potholes}
            selectedId={selectedId}
            onSelect={setSelectedId}
            focus={focus}
            fitSignal={fitSignal}
            fallbackCenter={options.center}
            onTilesFailed={() => setTilesFailed(true)}
          />
        </div>

        <div className="space-y-4">
          {selected && <PotholeDetail key={selected.id + selected.status} pothole={selected} canReview={data?.canReview ?? false} canCreateTicket={data?.canCreateTicket ?? false} onClose={() => setSelectedId(null)} onReviewed={afterReview} />}
          <PotholeList potholes={potholes} selectedId={selectedId} onSelect={chooseFromList} />
          <div className="rounded-xl border border-border bg-surface p-4 text-xs text-muted" data-testid="map-legend">
            <p className="mb-2 font-medium text-foreground">Marker colours</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {SEVERITIES.map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5"><span className={`h-3 w-3 rounded-full ${SEVERITY_DOT[s]}`} aria-hidden="true" />{SEVERITY_LABELS[s]}</span>
              ))}
            </div>
            <p className="mt-2">Dashed outline: waiting for review. Faded: repaired or rejected. Numbered circles group nearby potholes; click one to zoom in.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
