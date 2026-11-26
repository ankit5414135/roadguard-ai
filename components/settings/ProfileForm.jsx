"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import { useToast } from "@/components/providers/ToastProvider";
import { getFieldErrors, profileSchema } from "@/lib/validators";

// Edit your own name and phone. The email, role and status are shown but only an administrator can change them.
export default function ProfileForm({ account }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(account.name);
  const [phone, setPhone] = useState(account.phone);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const changed = name.trim() !== account.name || phone.trim() !== account.phone;

  async function submit(event) {
    event.preventDefault();
    setFormError("");
    const parsed = profileSchema.safeParse({ name, phone });
    if (!parsed.success) return setErrors(getFieldErrors(parsed.error));
    setErrors({});
    setBusy(true);
    try {
      const response = await fetch("/api/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { if (data.fieldErrors) setErrors(data.fieldErrors); setFormError(data.error || "Could not save your details."); }
      else { toast.success("Your details were saved."); router.refresh(); }
    } catch { setFormError("Could not reach the server. Check your connection and try again."); }
    setBusy(false);
  }

  return (
    <Card as="section" id="profile" data-testid="profile-card">
      <h2 className="font-semibold">Your details</h2>
      <p className="mt-1 text-sm text-muted">Shown to colleagues on tickets, teams and complaints.</p>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <FormField id="profile-name" label="Full name" error={errors.name}>{(props) => <Input {...props} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />}</FormField>
        <FormField id="profile-phone" label="Phone" error={errors.phone} hint="Optional. Digits, spaces, + ( ) and - only.">{(props) => <Input {...props} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={15} autoComplete="tel" inputMode="tel" />}</FormField>
        <FormField id="profile-email" label="Email" hint="Your sign-in. Ask an administrator if it has to change.">{(props) => <Input {...props} value={account.email} readOnly disabled />}</FormField>
        {formError && <Alert tone="error">{formError}</Alert>}
        <Button type="submit" loading={busy} disabled={!changed}>{busy ? "Saving..." : "Save details"}</Button>
      </form>
    </Card>
  );
}
