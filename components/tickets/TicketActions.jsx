"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Pause, Play, RotateCcw, Send, Wrench } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import { inputClasses } from "@/components/ui/Input";
import { useToast } from "@/components/providers/ToastProvider";
import { validateUploadMeta } from "@/lib/detection";
import { getFieldErrors, ticketActionSchema } from "@/lib/validators";

// Sends one workflow action to the server and refreshes the page. Every panel below uses it.
function useTicketAction(ticketId) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");

  async function run(payload, successMessage) {
    setFormError("");
    const parsed = ticketActionSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(getFieldErrors(parsed.error));
      return false;
    }
    setErrors({});
    setBusy(payload.action);
    try {
      const response = await fetch(`/api/tickets/${ticketId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setFormError(data.error || "Could not save the change.");
        setBusy("");
        return false;
      }
      toast.success(successMessage);
      router.refresh();
      setBusy("");
      return true;
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
      setBusy("");
      return false;
    }
  }
  return { run, busy, errors, formError };
}

const area = `${inputClasses} h-auto py-2`;

function AssignPanel({ ticket, teams }) {
  const { run, busy, errors, formError } = useTicketAction(ticket.ticketId);
  const [teamId, setTeamId] = useState(ticket.teamId || "");
  const team = teams.find((t) => t.id === teamId);
  const [workerId, setWorkerId] = useState(ticket.workerId || "");
  const [note, setNote] = useState("");

  function chooseTeam(id) {
    setTeamId(id);
    const next = teams.find((t) => t.id === id);
    setWorkerId(next ? (next.workers.some((w) => w.id === next.leaderId) ? next.leaderId : next.workers[0]?.id || "") : "");
  }

  return (
    <Card data-testid="assign-panel">
      <h2 className="font-semibold">{ticket.status === "assigned" ? "Reassign" : "Assign a team"}</h2>
      <p className="mt-1 text-sm text-muted">The chosen worker is notified and does the repair. The due date is {ticket.priority} priority.</p>
      <div className="mt-4 space-y-4">
        <FormField id="assign-team" label="Team" error={errors.teamId}>
          {(props) => (
            <select {...props} value={teamId} onChange={(e) => chooseTeam(e.target.value)} className={inputClasses}>
              <option value="">Choose a team</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
        </FormField>
        <FormField id="assign-worker" label="Worker" error={errors.workerId}>
          {(props) => (
            <select {...props} value={workerId} onChange={(e) => setWorkerId(e.target.value)} className={inputClasses} disabled={!team}>
              <option value="">{team ? "Choose a worker" : "Choose a team first"}</option>
              {team?.workers.map((w) => <option key={w.id} value={w.id}>{w.name}{w.id === team.leaderId ? " (team leader)" : ""}</option>)}
            </select>
          )}
        </FormField>
        <FormField id="assign-note" label="Note for the crew (optional)" error={errors.note}>
          {(props) => <textarea {...props} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={area} />}
        </FormField>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Button onClick={() => run({ action: "assign", teamId, workerId, note }, `${ticket.ticketId} assigned.`)} loading={busy === "assign"} disabled={!!busy}>
          <Send className="h-4 w-4" aria-hidden="true" /> {ticket.status === "assigned" ? "Reassign" : "Assign"}
        </Button>
      </div>
    </Card>
  );
}

function PhotoUpload({ ticket }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const problem = validateUploadMeta(file);
    if (problem) return setError(problem);
    setError("");
    setBusy(true);
    try {
      const form = new FormData();
      form.append("image", file);
      const response = await fetch(`/api/tickets/${ticket.ticketId}/photo`, { method: "POST", body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) setError(data.error || "Could not save the photo.");
      else {
        toast.success("Repair photo saved.");
        router.refresh();
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <div>
      <label htmlFor="after-photo" className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-surface-muted">
        <Camera className="h-4 w-4" aria-hidden="true" /> {busy ? "Uploading..." : ticket.afterPhoto ? "Replace repair photo" : "Add photo of the finished repair"}
      </label>
      <input id="after-photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={upload} disabled={busy} />
      {error && <p className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
    </div>
  );
}

function WorkPanel({ ticket }) {
  const { run, busy, errors, formError } = useTicketAction(ticket.ticketId);
  const [note, setNote] = useState("");
  const [cost, setCost] = useState("");
  const can = ticket.can;

  return (
    <Card data-testid="work-panel">
      <h2 className="font-semibold">Your repair job</h2>
      <div className="mt-4 space-y-4">
        {can.start && (
          <>
            <p className="text-sm text-muted">When your crew reaches the site, start the job.</p>
            <Button onClick={() => run({ action: "start" }, "Work started.")} loading={busy === "start"} disabled={!!busy}><Play className="h-4 w-4" aria-hidden="true" /> Start work</Button>
          </>
        )}
        {can.resume && (
          <>
            <p className="text-sm text-muted">The work is paused. Resume it when you can continue.</p>
            <Button onClick={() => run({ action: "resume" }, "Work resumed.")} loading={busy === "resume"} disabled={!!busy}><Play className="h-4 w-4" aria-hidden="true" /> Resume work</Button>
          </>
        )}
        {can.resolve && (
          <>
            {can.photo && <PhotoUpload ticket={ticket} />}
            <FormField id="work-note" label="Repair note" error={errors.note} hint="Describe the repair when finishing, or the reason when pausing.">
              {(props) => <textarea {...props} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={area} />}
            </FormField>
            <FormField id="work-cost" label="Repair cost in rupees (optional)" error={errors.repairCost}>
              {(props) => <input {...props} type="number" inputMode="decimal" min="0" step="1" value={cost} onChange={(e) => setCost(e.target.value)} className={inputClasses} />}
            </FormField>
            {formError && <Alert tone="error">{formError}</Alert>}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => run({ action: "resolve", note, repairCost: cost }, "Repair finished. An officer will check it.")} loading={busy === "resolve"} disabled={!!busy}><Wrench className="h-4 w-4" aria-hidden="true" /> Mark repair finished</Button>
              <Button variant="secondary" onClick={() => run({ action: "hold", note }, "Work paused.")} loading={busy === "hold"} disabled={!!busy}><Pause className="h-4 w-4" aria-hidden="true" /> Pause work</Button>
            </div>
          </>
        )}
        {!can.resolve && formError && <Alert tone="error">{formError}</Alert>}
      </div>
    </Card>
  );
}

function VerifyPanel({ ticket }) {
  const { run, busy, errors, formError } = useTicketAction(ticket.ticketId);
  const [note, setNote] = useState("");
  return (
    <Card data-testid="verify-panel">
      <h2 className="font-semibold">Check the repair</h2>
      <p className="mt-1 text-sm text-muted">Approving closes the ticket and the citizen's complaint. Sending it back needs a reason for the crew.</p>
      <div className="mt-4 space-y-4">
        <FormField id="verify-note" label="Note (required when sending back)" error={errors.note}>
          {(props) => <textarea {...props} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={area} />}
        </FormField>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => run({ action: "verify", note }, `${ticket.ticketId} closed.`)} loading={busy === "verify"} disabled={!!busy}><Check className="h-4 w-4" aria-hidden="true" /> Approve and close</Button>
          <Button variant="secondary" onClick={() => run({ action: "reject", note }, "Sent back to the crew.")} loading={busy === "reject"} disabled={!!busy}><RotateCcw className="h-4 w-4" aria-hidden="true" /> Send back</Button>
        </div>
      </div>
    </Card>
  );
}

function NoteForm({ ticket }) {
  const { run, busy, errors, formError } = useTicketAction(ticket.ticketId);
  const [note, setNote] = useState("");
  async function add() {
    if (await run({ action: "note", note }, "Note added.")) setNote("");
  }
  return (
    <Card data-testid="note-form">
      <h2 className="font-semibold">Add a note</h2>
      <div className="mt-3 space-y-3">
        <FormField id="ticket-note" label="Note" error={errors.note}>
          {(props) => <textarea {...props} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={area} />}
        </FormField>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Button variant="secondary" onClick={add} loading={busy === "note"} disabled={!!busy}>Add note</Button>
      </div>
    </Card>
  );
}

// Shows only the panels this person may use right now (the server decides: ticket.can).
export default function TicketActions({ ticket, teams }) {
  const can = ticket.can;
  const working = can.start || can.resume || can.resolve;
  return (
    <>
      {can.assign && <AssignPanel key={`${ticket.teamId}-${ticket.status}`} ticket={ticket} teams={teams} />}
      {working && <WorkPanel ticket={ticket} />}
      {can.verify && <VerifyPanel ticket={ticket} />}
      {can.note && <NoteForm ticket={ticket} />}
    </>
  );
}
