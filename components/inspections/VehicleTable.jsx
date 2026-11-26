"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import Input, { inputClasses } from "@/components/ui/Input";
import StatusBadge from "@/components/ui/StatusBadge";
import { useToast } from "@/components/providers/ToastProvider";
import { VEHICLE_STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { getFieldErrors, vehicleCreateSchema, vehicleUpdateSchema } from "@/lib/validators";

const MANUAL = ["available", "maintenance", "offline"];

async function send(url, method, body) {
  const response = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { ok: response.ok, data: await response.json().catch(() => ({})) };
}

function AddVehicle({ officers }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [registrationNumber, setReg] = useState("");
  const [status, setStatus] = useState("available");
  const [assignedOfficerId, setOfficer] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const parsed = vehicleCreateSchema.safeParse({ registrationNumber, status, assignedOfficerId });
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    setErrors({}); setFormError(""); setBusy(true);
    try {
      const { ok, data } = await send("/api/vehicles", "POST", parsed.data);
      if (!ok) { if (data.fieldErrors) setErrors(data.fieldErrors); setFormError(data.error || "Could not add the vehicle."); }
      else { toast.success(`${data.vehicle.vehicleId} added.`); setReg(""); setOfficer(""); setOpen(false); router.refresh(); }
    } catch { setFormError("Could not reach the server. Check your connection and try again."); }
    setBusy(false);
  }

  if (!open) return <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" /> Add vehicle</Button>;
  return (
    <Card className="mb-4" data-testid="add-vehicle">
      <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-4">
        <FormField id="new-reg" label="Registration number" error={errors.registrationNumber}>
          {(props) => <Input {...props} value={registrationNumber} onChange={(e) => setReg(e.target.value)} placeholder="PB08 DM 1106" />}
        </FormField>
        <FormField id="new-status" label="Status" error={errors.status}>
          {(props) => <select {...props} value={status} onChange={(e) => setStatus(e.target.value)} className={inputClasses}>{MANUAL.map((s) => <option key={s} value={s}>{VEHICLE_STATUS_LABELS[s]}</option>)}</select>}
        </FormField>
        <FormField id="new-officer" label="Officer (optional)" error={errors.assignedOfficerId}>
          {(props) => <select {...props} value={assignedOfficerId} onChange={(e) => setOfficer(e.target.value)} className={inputClasses}><option value="">No officer</option>{officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}
        </FormField>
        <div className="flex items-end gap-2">
          <Button type="submit" loading={busy}>Add</Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        </div>
        {formError && <div className="sm:col-span-4"><Alert tone="error">{formError}</Alert></div>}
      </form>
    </Card>
  );
}

function VehicleRow({ vehicle, officers, canManage }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [registrationNumber, setReg] = useState(vehicle.registrationNumber);
  const [status, setStatus] = useState(MANUAL.includes(vehicle.status) ? vehicle.status : "available");
  const [officerId, setOfficer] = useState(vehicle.officerId || "none");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const running = vehicle.status === "active";

  async function save() {
    const payload = { registrationNumber, assignedOfficerId: officerId };
    if (!running) payload.status = status;
    const parsed = vehicleUpdateSchema.safeParse(payload);
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    setErrors({}); setFormError(""); setBusy(true);
    try {
      const { ok, data } = await send(`/api/vehicles/${vehicle.vehicleId}`, "PATCH", parsed.data);
      if (!ok) { if (data.fieldErrors) setErrors(data.fieldErrors); setFormError(data.error || "Could not save."); }
      else { toast.success(`${vehicle.vehicleId} updated.`); setEditing(false); router.refresh(); }
    } catch { setFormError("Could not reach the server. Check your connection and try again."); }
    setBusy(false);
  }

  return (
    <li className="px-5 py-3.5" data-vehicle-id={vehicle.vehicleId}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 text-sm">
          <span className="font-medium">{vehicle.vehicleId}</span> <span className="text-muted">{vehicle.registrationNumber}</span>
          <span className="mt-0.5 block text-xs text-muted">
            {vehicle.officer ? `Officer: ${vehicle.officer}` : "No officer assigned"} · {vehicle.driveCount} drive{vehicle.driveCount === 1 ? "" : "s"}
            {vehicle.lastInspectionAt ? ` · last drive ${formatDateTime(vehicle.lastInspectionAt)}` : ""}
          </span>
          {vehicle.runningDrive && (
            <span className="mt-0.5 block text-xs">On <Link href={`/inspections/${vehicle.runningDrive}`} className="font-medium text-brand underline-offset-2 hover:underline">{vehicle.runningDrive}</Link>{vehicle.currentRoute ? `: ${vehicle.currentRoute}` : ""}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge kind="vehicle" value={vehicle.status} />
          {canManage && !editing && <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>Edit</Button>}
        </div>
      </div>
      {editing && (
        <div className="mt-3 grid gap-3 sm:grid-cols-4" data-testid={`edit-${vehicle.vehicleId}`}>
          <FormField id={`reg-${vehicle.vehicleId}`} label="Registration" error={errors.registrationNumber}>{(props) => <Input {...props} value={registrationNumber} onChange={(e) => setReg(e.target.value)} />}</FormField>
          <FormField id={`st-${vehicle.vehicleId}`} label="Status" error={errors.status} hint={running ? "On a running drive" : undefined}>
            {(props) => <select {...props} value={status} onChange={(e) => setStatus(e.target.value)} className={inputClasses} disabled={running}>{MANUAL.map((s) => <option key={s} value={s}>{VEHICLE_STATUS_LABELS[s]}</option>)}</select>}
          </FormField>
          <FormField id={`of-${vehicle.vehicleId}`} label="Officer" error={errors.assignedOfficerId}>
            {(props) => <select {...props} value={officerId} onChange={(e) => setOfficer(e.target.value)} className={inputClasses}><option value="none">No officer</option>{officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}
          </FormField>
          <div className="flex items-end gap-2">
            <Button size="sm" onClick={save} loading={busy}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
          {formError && <div className="sm:col-span-4"><Alert tone="error">{formError}</Alert></div>}
        </div>
      )}
    </li>
  );
}

export default function VehicleTable({ vehicles, officers, canManage }) {
  return (
    <>
      {canManage && <div className="mb-4"><AddVehicle officers={officers} /></div>}
      <Card className="p-0!" data-testid="vehicle-list">
        <div className="border-b border-border px-5 py-3 text-sm text-muted" data-testid="vehicle-total">{vehicles.length} vehicle{vehicles.length === 1 ? "" : "s"}</div>
        {vehicles.length === 0 ? <p className="p-6 text-sm text-muted">No vehicles yet.</p> : (
          <ul className="divide-y divide-border">
            {vehicles.map((v) => <VehicleRow key={`${v.vehicleId}-${v.status}-${v.officerId}-${v.registrationNumber}`} vehicle={v} officers={officers} canManage={canManage} />)}
          </ul>
        )}
      </Card>
    </>
  );
}
