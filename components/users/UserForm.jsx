"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Wand2 } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import Input, { inputClasses } from "@/components/ui/Input";
import PasswordInput from "@/components/ui/PasswordInput";
import { useToast } from "@/components/providers/ToastProvider";
import { ROLE_LABELS } from "@/lib/roles";
import { createUserSchema, getFieldErrors } from "@/lib/validators";

// A readable temporary password that passes the password rules (letters + numbers, 12 characters).
function generatePassword() {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
  const digits = "23456789";
  const pick = (set) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
  const chars = [pick(digits), pick(digits), pick(digits), ...Array.from({ length: 9 }, () => pick(letters))];
  return chars.sort(() => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 - 0.5).join("");
}

// An admin creates an account. `roles` are the roles this admin may give (never their own rank or above).
export default function UserForm({ roles }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState({ name: "", email: "", phone: "", role: roles.includes("field_worker") ? "field_worker" : roles[0] || "", password: "", status: "active" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);
  const set = (patch) => setValues((v) => ({ ...v, ...patch }));

  async function submit(event) {
    event.preventDefault();
    setFormError("");
    const parsed = createUserSchema.safeParse(values);
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    try {
      const response = await fetch("/api/users", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setFormError(data.error || "Could not create the account.");
      } else {
        toast.success(`${data.user.name} was added.`);
        router.push(`/users/${data.user.id}?created=1`);
        return;
      }
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <Card className="max-w-2xl">
      <form onSubmit={submit} noValidate className="space-y-5" data-testid="user-form">
        <FormField id="name" label="Full name" error={errors.name}>{(props) => <Input {...props} value={values.name} onChange={(e) => set({ name: e.target.value })} autoComplete="off" />}</FormField>
        <FormField id="email" label="Email" error={errors.email}>{(props) => <Input {...props} type="email" value={values.email} onChange={(e) => set({ email: e.target.value })} autoComplete="off" />}</FormField>
        <FormField id="phone" label="Phone (optional)" error={errors.phone}>{(props) => <Input {...props} type="tel" value={values.phone} onChange={(e) => set({ phone: e.target.value })} />}</FormField>
        <FormField id="role" label="Role" error={errors.role} hint="You can only create accounts ranked below your own.">
          {(props) => (
            <select {...props} value={values.role} onChange={(e) => set({ role: e.target.value })} className={inputClasses}>
              {roles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          )}
        </FormField>
        <FormField id="password" label="Temporary password" error={errors.password} hint="At least 8 characters with a letter and a number. Give it to the person yourself: it is not emailed.">
          {(props) => (
            <div className="flex gap-2">
              <div className="flex-1">
                {shown ? <Input {...props} value={values.password} onChange={(e) => set({ password: e.target.value })} autoComplete="off" /> : <PasswordInput {...props} value={values.password} onChange={(e) => set({ password: e.target.value })} autoComplete="new-password" />}
              </div>
              <Button type="button" variant="secondary" onClick={() => { set({ password: generatePassword() }); setShown(true); }}><Wand2 className="h-4 w-4" aria-hidden="true" /> Generate</Button>
            </div>
          )}
        </FormField>
        <FormField id="status" label="Status" error={errors.status}>
          {(props) => (
            <select {...props} value={values.status} onChange={(e) => set({ status: e.target.value })} className={inputClasses}>
              <option value="active">Active (can sign in)</option>
              <option value="disabled">Disabled (cannot sign in)</option>
            </select>
          )}
        </FormField>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Button type="submit" loading={busy}>{busy ? "Creating..." : "Create account"}</Button>
      </form>
    </Card>
  );
}
