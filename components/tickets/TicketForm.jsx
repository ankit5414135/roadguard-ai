"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import { inputClasses } from "@/components/ui/Input";
import { useToast } from "@/components/providers/ToastProvider";
import { SEVERITIES, SEVERITY_LABELS, TICKET_DUE_DAYS } from "@/lib/constants";
import { getFieldErrors, ticketCreateSchema } from "@/lib/validators";

// Opens a repair ticket for one confirmed pothole. `potholes` = confirmed potholes that have no ticket yet.
export default function TicketForm({ potholes, initialPotholeId = "" }) {
  const router = useRouter();
  const toast = useToast();
  const [potholeId, setPotholeId] = useState(potholes.some((p) => p.potholeId === initialPotholeId) ? initialPotholeId : "");
  const [priority, setPriority] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const chosen = potholes.find((p) => p.potholeId === potholeId);
  const effective = priority || chosen?.severity;

  async function submit(event) {
    event.preventDefault();
    setFormError("");
    const parsed = ticketCreateSchema.safeParse({ potholeId, priority, note });
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    try {
      const response = await fetch("/api/tickets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setFormError(data.error || "Could not open the ticket.");
      } else {
        toast.success(`${data.ticket.ticketId} opened.`);
        router.push(`/tickets/${data.ticket.ticketId}?created=1`);
        return;
      }
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <Card className="max-w-2xl">
      {potholes.length === 0 ? (
        <p className="text-sm text-muted" data-testid="no-potholes">Every confirmed pothole already has a ticket. New ones appear here after an officer confirms them on the map.</p>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5" data-testid="ticket-form">
          <FormField id="potholeId" label="Pothole" error={errors.potholeId} hint="Confirmed potholes that are waiting for a repair team.">
            {(props) => (
              <select {...props} value={potholeId} onChange={(e) => setPotholeId(e.target.value)} className={inputClasses}>
                <option value="">Choose a pothole</option>
                {potholes.map((p) => <option key={p.potholeId} value={p.potholeId}>{p.potholeId} · {SEVERITY_LABELS[p.severity]} · {p.road}</option>)}
              </select>
            )}
          </FormField>
          <FormField id="priority" label="Priority" error={errors.priority} hint={effective ? `Due ${TICKET_DUE_DAYS[effective]} days after opening. Defaults to the pothole's severity.` : "Defaults to the pothole's severity."}>
            {(props) => (
              <select {...props} value={priority} onChange={(e) => setPriority(e.target.value)} className={inputClasses}>
                <option value="">{chosen ? `Same as severity (${SEVERITY_LABELS[chosen.severity]})` : "Same as severity"}</option>
                {SEVERITIES.map((s) => <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>)}
              </select>
            )}
          </FormField>
          <FormField id="note" label="Note (optional)" error={errors.note}>
            {(props) => <textarea {...props} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClasses} h-auto py-2`} />}
          </FormField>
          {formError && <Alert tone="error">{formError}</Alert>}
          <Button type="submit" loading={busy}>{busy ? "Opening..." : "Open ticket"}</Button>
        </form>
      )}
    </Card>
  );
}
