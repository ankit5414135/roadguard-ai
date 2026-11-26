"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import { inputClasses } from "@/components/ui/Input";
import { useToast } from "@/components/providers/ToastProvider";
import { SEVERITIES, SEVERITY_LABELS } from "@/lib/constants";
import { complaintReviewSchema, getFieldErrors } from "@/lib/validators";

// For officers and admins: verify the complaint (turns it into a pothole record) or reject it with a reason.
export default function ReviewPanel({ complaint }) {
  const router = useRouter();
  const toast = useToast();
  const [severity, setSeverity] = useState(complaint.severity || "");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState("");

  async function decide(action) {
    setFormError("");
    const payload = { action, severity: action === "verify" ? severity || undefined : undefined, note };
    const parsed = complaintReviewSchema.safeParse(payload);
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    if (action === "verify" && !severity) return setErrors({ severity: "Choose a severity." });
    setErrors({});

    setBusy(action);
    try {
      const response = await fetch(`/api/complaints/${complaint.complaintId}/review`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setFormError(data.error || "Could not save the decision.");
      } else {
        toast.success(action === "verify" ? `${complaint.complaintId} verified.` : `${complaint.complaintId} rejected.`);
        router.refresh();
      }
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    }
    setBusy("");
  }

  return (
    <Card data-testid="review-panel">
      <h2 className="font-semibold">Your decision</h2>
      <p className="mt-1 text-sm text-muted">Verifying creates a pothole record (or links to one that is already there). Rejecting needs a reason the citizen will see.</p>

      <div className="mt-4 space-y-4">
        <FormField id="review-severity" label="Severity" error={errors.severity} hint={complaint.severity ? "Suggested by the automatic analysis. Change it if you disagree." : "No automatic suggestion. Judge it from the photo and description."}>
          {(props) => (
            <select {...props} value={severity} onChange={(e) => setSeverity(e.target.value)} className={inputClasses}>
              <option value="">Choose a severity</option>
              {SEVERITIES.map((s) => <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>)}
            </select>
          )}
        </FormField>
        <FormField id="review-note" label="Note (required when rejecting)" error={errors.note}>
          {(props) => <textarea {...props} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClasses} h-auto py-2`} />}
        </FormField>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="flex gap-2">
          <Button onClick={() => decide("verify")} loading={busy === "verify"} disabled={!!busy}><Check className="h-4 w-4" aria-hidden="true" /> Verify</Button>
          <Button variant="secondary" onClick={() => decide("reject")} loading={busy === "reject"} disabled={!!busy}><X className="h-4 w-4" aria-hidden="true" /> Reject</Button>
        </div>
      </div>
    </Card>
  );
}
