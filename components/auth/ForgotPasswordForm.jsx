"use client";

import { useState } from "react";
import Link from "next/link";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import { forgotPasswordSchema, getFieldErrors } from "@/lib/validators";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [result, setResult] = useState(null); // { message, devResetLink }
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setErrors(getFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      if (!response.ok) {
        setFormError(data.error || "Something went wrong. Please try again.");
      } else {
        setResult(data);
      }
    } catch {
      setFormError("Network error. Check your connection and try again.");
    }
    setLoading(false);
  }

  if (result) {
    return (
      <div className="space-y-4">
        <Alert tone="success">{result.message}</Alert>

        {result.devResetLink ? (
          <Alert tone="info">
            <p className="font-medium">Development mode</p>
            <p className="mt-1">
              Email sending is not configured, so <strong>no email was sent</strong>. Use this one-time link
              (valid for 1 hour) to choose a new password:
            </p>
            <Button href={result.devResetLink} size="sm" className="mt-3">
              Open reset link
            </Button>
          </Alert>
        ) : (
          <Alert tone="info">
            No email was sent because email delivery is not configured. In development, a reset link appears
            here only when the address belongs to an account.
          </Alert>
        )}

        <Link href="/login" className="block text-center text-sm font-medium text-brand hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && <Alert tone="error">{formError}</Alert>}

      <FormField id="email" label="Email" error={errors.email}>
        {(props) => (
          <Input
            {...props}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={loading}
          />
        )}
      </FormField>

      <Button type="submit" size="lg" className="w-full" loading={loading}>
        Create reset link
      </Button>
    </form>
  );
}
