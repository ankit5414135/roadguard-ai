"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import PasswordInput from "@/components/ui/PasswordInput";
import { useToast } from "@/components/providers/ToastProvider";
import { getFieldErrors, resetPasswordSchema } from "@/lib/validators";

export default function ResetPasswordForm({ token, email }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState({ password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  // Someone opened /reset-password directly without a link.
  if (!token || !email) {
    return (
      <div className="space-y-4">
        <Alert tone="error">This reset link is incomplete. Request a new one.</Alert>
        <Link href="/forgot-password" className="block text-center text-sm font-medium text-brand hover:underline">
          Request a new reset link
        </Link>
      </div>
    );
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    const payload = { email, token, ...values };
    const parsed = resetPasswordSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(getFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (!response.ok) {
        setErrors(data.fieldErrors || {});
        setFormError(data.error || "Could not reset your password.");
        setLoading(false);
        return;
      }

      toast.success("Password updated.");
      router.push("/login?reset=1");
    } catch {
      setFormError("Network error. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && (
        <Alert tone="error">
          {formError}{" "}
          <Link href="/forgot-password" className="font-medium underline">
            Request a new link
          </Link>
        </Alert>
      )}

      <p className="text-sm text-muted">
        Choosing a new password for <strong className="text-foreground">{email}</strong>
      </p>

      <FormField
        id="password"
        label="New password"
        error={errors.password}
        hint="At least 8 characters, with a letter and a number."
      >
        {(props) => (
          <PasswordInput
            {...props}
            name="password"
            autoComplete="new-password"
            value={values.password}
            onChange={handleChange}
            disabled={loading}
          />
        )}
      </FormField>

      <FormField id="confirmPassword" label="Confirm new password" error={errors.confirmPassword}>
        {(props) => (
          <PasswordInput
            {...props}
            name="confirmPassword"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={handleChange}
            disabled={loading}
          />
        )}
      </FormField>

      <Button type="submit" size="lg" className="w-full" loading={loading}>
        Update password
      </Button>
    </form>
  );
}
