"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LocateFixed } from "lucide-react";
import ImageWithBoxes from "@/components/detection/ImageWithBoxes";
import Alert from "@/components/ui/Alert";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import Input, { inputClasses } from "@/components/ui/Input";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/providers/ToastProvider";
import { SIMULATION_NOTICE } from "@/lib/detection";
import { formatDate, formatWardNumber } from "@/lib/format";
import { saveDetectionSchema, getFieldErrors } from "@/lib/validators";

// The result of one scan: the photo with boxes, the list of detections, and (until saved)
// the form that turns the chosen detections into pothole records.
export default function ScanResult({ scan, roads, drives = [] }) {
  const router = useRouter();
  const toast = useToast();
  const [selected, setSelected] = useState(scan.detections.map((_, index) => index));
  const [roadId, setRoadId] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [inspectionId, setInspectionId] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const saved = scan.status === "saved";
  const canSave = scan.status === "analyzed" && scan.detections.length > 0;

  function toggle(index) {
    setSelected((current) => (current.includes(index) ? current.filter((i) => i !== index) : [...current, index].sort((a, b) => a - b)));
  }

  function chooseRoad(id) {
    setRoadId(id);
    const road = roads.find((r) => r.id === id);
    // Start from the middle of the road; the person can adjust it or use their real location
    if (road?.latitude != null && !latitude && !longitude) {
      setLatitude(String(road.latitude));
      setLongitude(String(road.longitude));
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) return toast.error("Your browser cannot share its location.");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(5));
        setLongitude(position.coords.longitude.toFixed(5));
        toast.success("Location filled in.");
      },
      () => toast.error("Could not read your location. Type the coordinates instead."),
      { timeout: 10000 }
    );
  }

  async function save(event) {
    event.preventDefault();
    setFormError("");
    const parsed = saveDetectionSchema.safeParse({ roadId, latitude, longitude, detections: selected, inspectionId });
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    setErrors({});

    setBusy(true);
    try {
      const response = await fetch(`/api/detections/${scan.scanId}/save`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setFormError(data.error || "Could not save. Please try again.");
        setBusy(false);
        return;
      }
      toast.success(`${data.scan.potholeIds.length} pothole record${data.scan.potholeIds.length === 1 ? "" : "s"} created.`);
      router.refresh();
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <ImageWithBoxes src={scan.imageUrl} alt={`Uploaded road photo ${scan.originalName || scan.scanId}`} detections={scan.detections} selected={saved ? undefined : selected} />
        <p className="mt-3 text-xs text-muted">
          {scan.scanId} · {scan.originalName || "photo"} · uploaded {formatDate(scan.createdAt)}
          {scan.uploadedBy?.name ? ` by ${scan.uploadedBy.name}` : ""} · analyzed in {scan.processingMs} ms
        </p>
        <Alert tone="info" className="mt-3">{scan.analysisNote ? `${scan.analysisNote} ` : ""}{SIMULATION_NOTICE}</Alert>
      </div>

      <div className="space-y-4 lg:col-span-2">
        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Result</h2>
            <Badge tone={saved ? "low" : "medium"}>{saved ? "Saved" : "Not saved yet"}</Badge>
          </div>

          {scan.detections.length === 0 ? (
            <p className="mt-3 text-sm" data-testid="no-detections">No potholes were found in this photo. Nothing can be saved.</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted" data-testid="detection-count">
                {scan.detections.length} pothole{scan.detections.length === 1 ? "" : "s"} detected.
              </p>
              <ul className="mt-3 divide-y divide-border">
                {scan.detections.map((d, index) => (
                  <li key={index} className="flex items-start gap-3 py-3 text-sm">
                    {canSave && (
                      <input
                        type="checkbox"
                        id={`detection-${index}`}
                        checked={selected.includes(index)}
                        onChange={() => toggle(index)}
                        className="mt-1 h-4 w-4 accent-[var(--brand)]"
                        aria-label={`Include detection ${index + 1}`}
                      />
                    )}
                    <label htmlFor={`detection-${index}`} className="min-w-0 flex-1">
                      <span className="font-medium">#{index + 1}</span>
                      <span className="ml-2 text-muted">{d.confidence}% confidence</span>
                      <span className="block text-xs text-muted">About {d.sizeLengthM} m × {d.sizeWidthM} m</span>
                    </label>
                    <StatusBadge kind="severity" value={d.severity} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        {saved && (
          <Card data-testid="saved-summary">
            <h2 className="font-semibold">Saved as pothole records</h2>
            <p className="mt-1 text-sm text-muted">
              {scan.potholeIds.map((id, i) => (
                <span key={id}>
                  {i > 0 && ", "}
                  <Link href={`/map?pothole=${id}`} className="font-medium text-brand underline-offset-2 hover:underline">{id}</Link>
                </span>
              ))}
              {scan.roadName ? ` on ${scan.roadName}` : ""}. They now wait for an officer to review them on the map.
            </p>
            {scan.latitude != null && <p className="mt-1 text-xs text-muted">Location {scan.latitude}, {scan.longitude}</p>}
          </Card>
        )}

        {canSave && (
          <Card>
            <form onSubmit={save} noValidate className="space-y-4">
              <h2 className="font-semibold">Save as pothole records</h2>

              <FormField id="roadId" label="Road" error={errors.roadId}>
                {(props) => (
                  <select {...props} value={roadId} onChange={(e) => chooseRoad(e.target.value)} className={inputClasses}>
                    <option value="">Choose a road</option>
                    {roads.map((road) => (
                      <option key={road.id} value={road.id}>{road.name} ({formatWardNumber(road.ward)})</option>
                    ))}
                  </select>
                )}
              </FormField>

              {drives.length > 0 && (
                <FormField id="inspectionId" label="Inspection drive (optional)" error={errors.inspectionId} hint="Count this photo and its potholes for a drive that is running now.">
                  {(props) => (
                    <select {...props} value={inspectionId} onChange={(e) => setInspectionId(e.target.value)} className={inputClasses}>
                      <option value="">Not part of a drive</option>
                      {drives.map((d) => <option key={d.inspectionId} value={d.inspectionId}>{d.inspectionId} · {d.routeName}</option>)}
                    </select>
                  )}
                </FormField>
              )}

              <div className="grid grid-cols-2 gap-3">
                <FormField id="latitude" label="Latitude" error={errors.latitude}>
                  {(props) => <Input {...props} inputMode="decimal" value={latitude} onChange={(e) => setLatitude(e.target.value)} />}
                </FormField>
                <FormField id="longitude" label="Longitude" error={errors.longitude}>
                  {(props) => <Input {...props} inputMode="decimal" value={longitude} onChange={(e) => setLongitude(e.target.value)} />}
                </FormField>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={useMyLocation}>
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
                Use my current location
              </Button>

              {errors.detections && <p className="text-xs text-red-600 dark:text-red-400">{errors.detections}</p>}
              {formError && <Alert tone="error">{formError}</Alert>}

              <Button type="submit" loading={busy} className="w-full">
                Save {selected.length} pothole{selected.length === 1 ? "" : "s"}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
