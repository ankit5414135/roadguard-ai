"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/providers/ToastProvider";

// Delete with an "are you sure" step. The server refuses when the team has ticket history.
export default function DeleteTeam({ team }) {
  const router = useRouter();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/teams/${team.id}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setError(data.error || "Could not delete the team."); setConfirm(false); }
      else { toast.success(`${team.name} was deleted.`); router.push("/teams"); router.refresh(); return; }
    } catch { setError("Could not reach the server. Check your connection and try again."); }
    setBusy(false);
  }

  return (
    <div data-testid="delete-team">
      {error && <Alert tone="error" className="mb-3">{error}</Alert>}
      {confirm ? (
        <div className="space-y-3">
          <p className="text-sm">Delete {team.name}? This cannot be undone.</p>
          <div className="flex gap-2">
            <Button onClick={remove} loading={busy}><Trash2 className="h-4 w-4" aria-hidden="true" /> Yes, delete</Button>
            <Button variant="ghost" onClick={() => setConfirm(false)} disabled={busy}>Keep</Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" aria-hidden="true" /> Delete team</Button>
      )}
    </div>
  );
}
