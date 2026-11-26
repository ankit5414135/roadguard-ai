"use client";

import { useEffect, useRef, useState } from "react";
import { LocateFixed, Maximize2 } from "lucide-react";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";

const SEVERITY_COLORS = { critical: "#dc2626", high: "#ea580c", medium: "#f59e0b", low: "#16a34a" };
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function makeIcon(L, item, selected) {
  const color = SEVERITY_COLORS[item.severity] || "#64748b";
  return L.divIcon({
    className: "rg-marker-wrap",
    html: `<span class="rg-marker is-${item.status}${selected ? " is-selected" : ""}" style="background:${color}"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

// The map itself. It only draws what it is given (markers) and tells the parent what was clicked.
// Leaflet works with the real browser page, so it is loaded inside useEffect (never on the server).
export default function LeafletMap({ markers, selectedId, onSelect, focus, fitSignal, fallbackCenter, onTilesFailed }) {
  const containerRef = useRef(null);
  const stateRef = useRef({ L: null, map: null, cluster: null, byId: new Map(), tileErrors: 0, lastFit: -1, lastFocus: 0, shownSelected: null });
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const [ready, setReady] = useState(false);
  const [locationError, setLocationError] = useState("");
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // 1. Create the map once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      window.L = L; // the cluster plugin looks for the global "L"
      await import("leaflet.markercluster");
      if (cancelled || !containerRef.current) return;

      const start = fallbackCenter ? [fallbackCenter.latitude, fallbackCenter.longitude] : [20.59, 78.96];
      const map = L.map(containerRef.current, { zoomControl: true }).setView(start, fallbackCenter ? 12 : 5);
      const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      tiles.on("tileerror", () => {
        stateRef.current.tileErrors += 1;
        if (stateRef.current.tileErrors === 3) onTilesFailed?.();
      });
      const cluster = L.markerClusterGroup({ maxClusterRadius: 45, showCoverageOnHover: false, spiderfyOnMaxZoom: true, disableClusteringAtZoom: 18 });
      map.addLayer(cluster);
      map.on("zoomend", () => containerRef.current && (containerRef.current.dataset.zoom = String(map.getZoom())));
      Object.assign(stateRef.current, { L, map, cluster });
      containerRef.current.dataset.zoom = String(map.getZoom());
      setReady(true);
    })();
    return () => {
      cancelled = true;
      const { map } = stateRef.current;
      if (map) map.remove();
      stateRef.current = { L: null, map: null, cluster: null, byId: new Map(), tileErrors: 0, lastFit: -1, lastFocus: 0, shownSelected: null };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Draw the markers whenever the list changes
  useEffect(() => {
    const { L, map, cluster, byId } = stateRef.current;
    if (!ready || !L) return;
    cluster.clearLayers();
    byId.clear();

    for (const item of markers) {
      const marker = L.marker([item.latitude, item.longitude], { icon: makeIcon(L, item, item.id === selectedRef.current), title: item.potholeId, alt: `${item.potholeId} ${item.severity}` });
      marker.bindPopup(`<strong>${escapeHtml(item.potholeId)}</strong><br>${escapeHtml(item.road)}`, { closeButton: false, autoPan: false });
      marker.on("click", () => onSelectRef.current(item.id));
      marker.rgItem = item;
      byId.set(item.id, marker);
      cluster.addLayer(marker);
    }
    if (containerRef.current) containerRef.current.dataset.markerCount = String(markers.length);

    // Fit the view to the markers on the first draw and whenever "Show all" is pressed
    if (markers.length && stateRef.current.lastFit !== fitSignal) {
      stateRef.current.lastFit = fitSignal;
      map.fitBounds(L.latLngBounds(markers.map((m) => [m.latitude, m.longitude])), { padding: [40, 40], maxZoom: 15 });
    }
  }, [markers, ready, fitSignal]);

  // 3. Highlight the selected marker. The highlight lives in the marker's icon, so it survives zooming and clustering.
  useEffect(() => {
    const { L, byId } = stateRef.current;
    if (!ready) return;
    const previous = stateRef.current.shownSelected && byId.get(stateRef.current.shownSelected);
    if (previous) previous.setIcon(makeIcon(L, previous.rgItem, false));
    const marker = byId.get(selectedId);
    if (marker) marker.setIcon(makeIcon(L, marker.rgItem, true));
    stateRef.current.shownSelected = marker ? selectedId : null;
  }, [selectedId, ready, markers]);

  // 4. "Go to this pothole" (from the list or a link): zoom in far enough that it stands alone, never cluster internals
  useEffect(() => {
    const { map, byId } = stateRef.current;
    if (!ready || !focus || focus.n === stateRef.current.lastFocus) return;
    const marker = byId.get(focus.id);
    if (!marker) return; // not drawn yet; this effect runs again when the markers arrive
    stateRef.current.lastFocus = focus.n;
    map.setView(marker.getLatLng(), 18, { animate: false });
  }, [focus, ready, markers]);

  function showMe() {
    setLocationError("");
    if (!navigator.geolocation) return setLocationError("Your browser cannot share its location.");
    navigator.geolocation.getCurrentPosition(
      (position) => stateRef.current.map.setView([position.coords.latitude, position.coords.longitude], 16),
      () => setLocationError("Could not read your location."),
      { timeout: 10000 }
    );
  }

  function showAll() {
    const { L, map } = stateRef.current;
    if (!markers.length) return;
    map.fitBounds(L.latLngBounds(markers.map((m) => [m.latitude, m.longitude])), { padding: [40, 40], maxZoom: 15 });
  }

  return (
    <div className="relative h-full min-h-[420px] overflow-hidden rounded-xl border border-border">
      <div ref={containerRef} className="h-full w-full" data-testid="map-canvas" data-ready={ready ? "true" : "false"} data-marker-count="0" role="application" aria-label="Map of potholes" />
      <div className="absolute right-3 top-3 z-[500] flex flex-col gap-2">
        <button type="button" onClick={showAll} className="flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium shadow hover:bg-surface-muted" aria-label="Show all potholes on the map">
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" /> Show all
        </button>
        <button type="button" onClick={showMe} className="flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium shadow hover:bg-surface-muted" aria-label="Show my location">
          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" /> My location
        </button>
      </div>
      {locationError && <p role="status" className="absolute bottom-8 left-3 z-[500] rounded-lg bg-surface px-3 py-1.5 text-xs shadow">{locationError}</p>}
    </div>
  );
}
