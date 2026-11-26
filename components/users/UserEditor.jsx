"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Trash2, UserCheck, UserX } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import Input, { inputClasses } from "@/components/ui/Input";
import PasswordInput from "@/components/ui/PasswordInput";
import { useToast } from "@/components/providers/ToastProvider";
import { ROLE_LABELS } from "@/lib/roles";
import { getFieldErrors, updateUserSchema } from "@/lib/validators";

// Everything an admin can do with one account. The server decides what is offered (can / assignableRoles) and checks again on every request.
export default function UserEditor({ user, can, assignableRoles }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [role, setRole] = useState(user.role);
  const [password, setPassword] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState({ tone: "", text: "" });
  const [busy, setBusy] = useState("");

  async function send(label, payload, success) {
    const parsed = updateUserSchema.safeParse(payload);
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error)), false;
    setErrors({});
    setMessage({ tone: "", text: "" });
    setBusy(label);
    try {
      const response = await fetch(`/api/users/${user.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setMessage({ tone: "error", text: data.error || "Could not save the change." });
        setBusy("");
        return false;
      }
      toast.success(success);
      router.refresh();
      setBusy("");
      return true;
    } catch {
      setMessage({ tone: "error", text: "Could not reach the server. Check your connection and try again." });
      setBusy("");
      return false;
    }
  }

  async function remove() {
    setBusy("delete");
    setMessage({ tone: "", text: "" });
    try {
      const response = await fetch(`/api/users/${user.id}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage({ tone: "error", text: data.error || "Could not delete the account." });
        setConfirmDelete(false);
      } else {
        toast.success(`${user.name} was deleted.`);
        router.push("/users");
        return;
      }
    } catch {
      setMessage({ tone: "error", text: "Could not reach the server. Check your connection and try again." });
    }
    setBusy("");
  }

  if (!can.edit && !can.delete && !can.deleteBlocked) return null;

  return (
    <div className="space-y-6">
      {message.text && <Alert tone={message.tone || "info"}>{message.text}</Alert>}

      {can.edit && (
        <>
          <Card data-testid="user-details-form">
            <h2 className="font-semibold">Details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <FormField id="edit-name" label="Full name" error={errors.name}>{(props) => <Input {...props} value={name} onChange={(e) => setName(e.target.value)} />}</FormField>
              <FormField id="edit-phone" label="Phone" error={errors.phone}>{(props) => <Input {...props} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}</FormField>
            </div>
            <Button className="mt-4" variant="secondary" onClick={() => send("details", { name, phone }, "Details saved.")} loading={busy === "details"} disabled={!!busy}>Save details</Button>
          </Card>

          <Card data-testid="user-role-form">
            <h2 className="font-semibold">Role and access</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <FormField id="edit-role" label="Role" error={errors.role}>
                {(props) => (
                  <select {...props} value={role} onChange={(e) => setRole(e.target.value)} className={inputClasses}>
                    {[...new Set([user.role, ...assignableRoles])].map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                  </select>
                )}
              </FormField>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => send("role", { role }, "Role saved.")} loading={busy === "role"} disabled={!!busy || role === user.role}>Change role</Button>
              {user.status === "active" ? (
                <Button variant="secondary" onClick={() => send("status", { status: "disabled" }, `${user.name} was disabled.`)} loading={busy === "status"} disabled={!!busy}><UserX className="h-4 w-4" aria-hidden="true" /> Disable account</Button>
              ) : (
                <Button variant="secondary" onClick={() => send("status", { status: "active" }, `${user.name} was enabled.`)} loading={busy === "status"} disabled={!!busy}><UserCheck className="h-4 w-4" aria-hidden="true" /> Enable account</Button>
              )}
            </div>
            <p className="mt-2 text-xs text-muted">A disabled account cannot sign in, and is signed out on its next request.</p>
          </Card>

          <Card data-testid="user-password-form">
            <h2 className="font-semibold">Set a new password</h2>
            <p className="mt-1 text-sm text-muted">For someone who forgot theirs. Give the new password to them yourself.</p>
            <div className="mt-4 max-w-sm">
              <FormField id="edit-password" label="New password" error={errors.password}>{(props) => <PasswordInput {...props} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />}</FormField>
            </div>
            <Button className="mt-4" variant="secondary" onClick={async () => { if (await send("password", { password }, "Password changed.")) setPassword(""); }} loading={busy === "password"} disabled={!!busy}><KeyRound className="h-4 w-4" aria-hidden="true" /> Set password</Button>
          </Card>
        </>
      )}

      {(can.delete || can.deleteBlocked) && (
        <Card data-testid="user-danger">
          <h2 className="font-semibold text-red-600 dark:text-red-400">Delete account</h2>
          {can.deleteBlocked ? (
            <p className="mt-2 text-sm text-muted">This account has records (see "Linked records"), so it cannot be deleted. Disable it instead.</p>
          ) : confirmDelete ? (
            <div className="mt-3 space-y-3">
              <p className="text-sm">Delete {user.name} for good? This cannot be undone.</p>
              <div className="flex gap-2">
                <Button onClick={remove} loading={busy === "delete"} disabled={!!busy}><Trash2 className="h-4 w-4" aria-hidden="true" /> Yes, delete</Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)} disabled={!!busy}>Keep</Button>
              </div>
            </div>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted">Only accounts without any records can be deleted.</p>
              <Button className="mt-3" variant="secondary" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" aria-hidden="true" /> Delete account</Button>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
