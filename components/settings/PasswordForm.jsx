"use client";

import { useState } from "react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import PasswordInput from "@/components/ui/PasswordInput";
import { changePasswordSchema, getFieldErrors } from "@/lib/validators";

// Change your password. It needs the current one, and signs you out everywhere afterwards.
export default function PasswordForm() {
  const [values, setValues] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function submit(event) {
    event.preventDefault();
    setFormError("");
    const parsed = changePasswordSchema.safeParse(values);
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    try {
      const response = await fetch("/api/me/password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { if (data.fieldErrors) setErrors(data.fieldErrors); setFormError(data.error || "Could not change the password."); setBusy(false); return; }
      window.location.assign("/api/auth/end-session?reason=changed"); // every sign-in is now invalid: go to the login page
      return;
    } catch { setFormError("Could not reach the server. Check your connection and try again."); }
    setBusy(false);
  }

  return (
    <Card as="section" id="password" data-testid="password-card">
      <h2 className="font-semibold">Change password</h2>
      <p className="mt-1 text-sm text-muted">At least 8 characters with a letter and a number. You will be signed out on every device and sign in again with the new password.</p>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <FormField id="currentPassword" label="Current password" error={errors.currentPassword}>{(props) => <PasswordInput {...props} value={values.currentPassword} onChange={set("currentPassword")} autoComplete="current-password" />}</FormField>
        <FormField id="newPassword" label="New password" error={errors.newPassword}>{(props) => <PasswordInput {...props} value={values.newPassword} onChange={set("newPassword")} autoComplete="new-password" />}</FormField>
        <FormField id="confirmPassword" label="Repeat the new password" error={errors.confirmPassword}>{(props) => <PasswordInput {...props} value={values.confirmPassword} onChange={set("confirmPassword")} autoComplete="new-password" />}</FormField>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Button type="submit" loading={busy}>{busy ? "Changing..." : "Change password"}</Button>
      </form>
    </Card>
  );
}
