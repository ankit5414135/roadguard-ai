"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import Input, { inputClasses } from "@/components/ui/Input";
import { useToast } from "@/components/providers/ToastProvider";
import { getFieldErrors, teamSchema } from "@/lib/validators";

// Create or edit a team. `workers` = active field workers, each with the team they are in now (a worker can be in one team only).
export default function TeamForm({ workers, team = null }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(team?.name || "");
  const [leaderId, setLeaderId] = useState(team?.leaderId || "");
  const [memberIds, setMemberIds] = useState((team?.memberIds || []).filter((id) => id !== team?.leaderId));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const available = (w) => !w.team || w.team.id === team?.id; // not in some other team
  const toggle = (id) => setMemberIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  async function submit(event) {
    event.preventDefault();
    setFormError("");
    const parsed = teamSchema.safeParse({ name, leaderId, memberIds: memberIds.filter((id) => id !== leaderId) });
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    try {
      const response = await fetch(team ? `/api/teams/${team.id}` : "/api/teams", { method: team ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setFormError(data.error || "Could not save the team.");
      } else {
        toast.success(team ? "Team saved." : `${data.team.name} created.`);
        router.push(`/teams/${data.team.id}${team ? "" : "?created=1"}`);
        router.refresh();
        return;
      }
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <Card className="max-w-2xl">
      <form onSubmit={submit} noValidate className="space-y-5" data-testid="team-form">
        <FormField id="name" label="Team name" error={errors.name}>{(props) => <Input {...props} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />}</FormField>
        <FormField id="leaderId" label="Team leader" error={errors.leaderId} hint="The leader gets the team's jobs by default. A worker can be in one team only.">
          {(props) => (
            <select {...props} value={leaderId} onChange={(e) => setLeaderId(e.target.value)} className={inputClasses}>
              <option value="">Choose the leader</option>
              {workers.filter(available).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          )}
        </FormField>
        <fieldset>
          <legend className="text-sm font-medium">Other members</legend>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2" data-testid="member-choices">
            {workers.filter((w) => w.id !== leaderId).map((w) => {
              const free = available(w);
              return (
                <li key={w.id}>
                  <label className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${free ? "cursor-pointer hover:bg-surface-muted" : "cursor-not-allowed opacity-60"} ${memberIds.includes(w.id) ? "border-brand bg-brand-soft" : "border-border"}`}>
                    <span className="flex items-center gap-2">
                      <input type="checkbox" checked={memberIds.includes(w.id)} onChange={() => toggle(w.id)} disabled={!free} className="h-4 w-4" />
                      {w.name}
                    </span>
                    {!free && <span className="text-xs text-muted">in {w.team.name}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
          {errors.memberIds && <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">{errors.memberIds}</p>}
          <p className="mt-2 text-sm text-muted" data-testid="member-summary">{memberIds.filter((id) => id !== leaderId).length + (leaderId ? 1 : 0)} member{memberIds.filter((id) => id !== leaderId).length + (leaderId ? 1 : 0) === 1 ? "" : "s"} including the leader</p>
        </fieldset>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" loading={busy}>{busy ? "Saving..." : team ? "Save team" : "Create team"}</Button>
          <Button href={team ? `/teams/${team.id}` : "/teams"} variant="ghost">Cancel</Button>
        </div>
      </form>
    </Card>
  );
}
