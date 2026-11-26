"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import Input, { inputClasses } from "@/components/ui/Input";
import { useToast } from "@/components/providers/ToastProvider";
import { getFieldErrors, inspectionCreateSchema } from "@/lib/validators";

// Plan a drive: a vehicle, the roads in driving order, and a date.
// `today` comes from the server, so the page looks the same on the server and in the browser.
export default function InspectionForm({ vehicles, roads, officers, isAdmin, today }) {
  const router = useRouter();
  const toast = useToast();
  const [vehicleId, setVehicleId] = useState("");
  const [officerId, setOfficerId] = useState("");
  const [scheduledFor, setScheduledFor] = useState(today);
  const [roadIds, setRoadIds] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const km = roadIds.reduce((sum, id) => sum + (roads.find((r) => r.id === id)?.lengthKm || 0), 0);
  const toggle = (id) => setRoadIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

  async function submit(event) {
    event.preventDefault();
    setFormError("");
    const parsed = inspectionCreateSchema.safeParse({ vehicleId, roadIds, scheduledFor, officerId });
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    if (isAdmin && !officerId) return setErrors({ officerId: "Choose the officer" });
    setErrors({});
    setBusy(true);
    try {
      const response = await fetch("/api/inspections", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setFormError(data.error || "Could not plan the drive.");
      } else {
        toast.success(`${data.inspection.inspectionId} planned.`);
        router.push(`/inspections/${data.inspection.inspectionId}?created=1`);
        return;
      }
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <Card className="max-w-2xl">
      <form onSubmit={submit} noValidate className="space-y-5" data-testid="inspection-form">
        <FormField id="vehicleId" label="Vehicle" error={errors.vehicleId} hint="Only available vehicles can be booked.">
          {(props) => (
            <select {...props} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className={inputClasses}>
              <option value="">Choose a vehicle</option>
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.label}{v.status === "active" ? " (on a drive now)" : ""}</option>)}
            </select>
          )}
        </FormField>
        {isAdmin && (
          <FormField id="officerId" label="Officer" error={errors.officerId}>
            {(props) => (
              <select {...props} value={officerId} onChange={(e) => setOfficerId(e.target.value)} className={inputClasses}>
                <option value="">Choose an officer</option>
                {officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            )}
          </FormField>
        )}
        <FormField id="scheduledFor" label="Date" error={errors.scheduledFor}>
          {(props) => <Input {...props} type="date" min={today} value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />}
        </FormField>

        <fieldset>
          <legend className="text-sm font-medium">Roads, in driving order</legend>
          <p className="mt-1 text-xs text-muted">The order you tick them is the order of the route.</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2" data-testid="road-choices">
            {roads.map((road) => {
              const position = roadIds.indexOf(road.id);
              return (
                <li key={road.id}>
                  <label className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${position >= 0 ? "border-brand bg-brand-soft" : "border-border hover:bg-surface-muted"}`}>
                    <span className="flex items-center gap-2">
                      <input type="checkbox" checked={position >= 0} onChange={() => toggle(road.id)} className="h-4 w-4" />
                      {road.name}
                    </span>
                    <span className="text-xs text-muted">{position >= 0 ? `#${position + 1} · ` : ""}{road.lengthKm} km</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {errors.roadIds && <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">{errors.roadIds}</p>}
          <p className="mt-2 text-sm" data-testid="route-summary">{roadIds.length} road{roadIds.length === 1 ? "" : "s"} · {Math.round(km * 10) / 10} km in total</p>
        </fieldset>

        {formError && <Alert tone="error">{formError}</Alert>}
        <Button type="submit" loading={busy}>{busy ? "Planning..." : "Plan drive"}</Button>
      </form>
    </Card>
  );
}
