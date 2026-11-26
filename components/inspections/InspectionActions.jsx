"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Play, Save, XCircle } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import { inputClasses } from "@/components/ui/Input";
import { useToast } from "@/components/providers/ToastProvider";
import { getFieldErrors, inspectionActionSchema } from "@/lib/validators";

// The buttons a person may use on this drive right now (the server decides: inspection.can).
export default function InspectionActions({ inspection }) {
  const router = useRouter();
  const toast = useToast();
  const can = inspection.can;
  const [covered, setCovered] = useState(String(inspection.coveredKm));
  const [images, setImages] = useState(String(inspection.imagesCaptured));
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState("");

  async function run(payload, message) {
    setFormError("");
    const parsed = inspectionActionSchema.safeParse(payload);
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    setErrors({});
    setBusy(payload.action);
    try {
      const response = await fetch(`/api/inspections/${inspection.inspectionId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setFormError(data.error || "Could not save the change.");
      } else {
        toast.success(message);
        setNote("");
        router.refresh();
      }
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    }
    setBusy("");
  }

  if (!can.start && !can.progress && !can.cancel) return null;

  return (
    <Card data-testid="inspection-actions">
      <h2 className="font-semibold">{can.progress ? "Run this drive" : "Start this drive"}</h2>
      <div className="mt-4 space-y-4">
        {can.start && (
          <>
            <p className="text-sm text-muted">Starting books the vehicle until you complete or cancel the drive.</p>
            <Button onClick={() => run({ action: "start" }, "Drive started.")} loading={busy === "start"} disabled={!!busy}><Play className="h-4 w-4" aria-hidden="true" /> Start drive</Button>
          </>
        )}
        {can.progress && (
          <>
            <p className="text-sm text-muted">Progress is entered by hand: the vehicle is not connected to the system yet. Numbers can only go up.</p>
            <div className="grid grid-cols-2 gap-3">
              <FormField id="coveredKm" label={`Distance covered (km, max ${inspection.totalKm})`} error={errors.coveredKm}>
                {(props) => <input {...props} type="number" inputMode="decimal" min="0" step="0.1" value={covered} onChange={(e) => setCovered(e.target.value)} className={inputClasses} />}
              </FormField>
              <FormField id="imagesCaptured" label="Photos taken" error={errors.imagesCaptured}>
                {(props) => <input {...props} type="number" inputMode="numeric" min="0" step="1" value={images} onChange={(e) => setImages(e.target.value)} className={inputClasses} />}
              </FormField>
            </div>
            <Button variant="secondary" onClick={() => run({ action: "progress", coveredKm: covered, imagesCaptured: images }, "Progress saved.")} loading={busy === "progress"} disabled={!!busy}><Save className="h-4 w-4" aria-hidden="true" /> Save progress</Button>
          </>
        )}
        <FormField id="drive-note" label={can.progress ? "Note (optional when completing, required when cancelling)" : "Note (required when cancelling)"} error={errors.note}>
          {(props) => <textarea {...props} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClasses} h-auto py-2`} />}
        </FormField>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="flex flex-wrap gap-2">
          {can.complete && <Button onClick={() => run({ action: "complete", note }, "Drive completed.")} loading={busy === "complete"} disabled={!!busy}><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Complete drive</Button>}
          {can.cancel && <Button variant="secondary" onClick={() => run({ action: "cancel", note }, "Drive cancelled.")} loading={busy === "cancel"} disabled={!!busy}><XCircle className="h-4 w-4" aria-hidden="true" /> Cancel drive</Button>}
        </div>
      </div>
    </Card>
  );
}
