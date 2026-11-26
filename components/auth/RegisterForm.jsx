"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import PasswordInput from "@/components/ui/PasswordInput";
import { useToast } from "@/components/providers/ToastProvider";
import { getFieldErrors, registerSchema } from "@/lib/validators";

const emptyValues = { name: "", email: "", phone: "", password: "", confirmPassword: "" };

export default function RegisterForm() {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState(emptyValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(getFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setErrors(data.fieldErrors || {});
        setFormError(data.error || "Could not create your account.");
        setLoading(false);
        return;
      }

      // Account exists now, so sign the new user in straight away.
      const result = await signIn("credentials", {
        email: values.email,
        password: values.password,
        remember: "false",
        redirect: false,
      });

      if (result?.error) {
        toast.success("Account created. Please sign in.");
        router.push("/login");
        return;
      }

      toast.success("Account created. Welcome to RoadGuard AI!");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setFormError("Network error. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && <Alert tone="error">{formError}</Alert>}

      <FormField id="name" label="Full name" error={errors.name}>
        {(props) => (
          <Input {...props} name="name" autoComplete="name" value={values.name} onChange={handleChange} disabled={loading} />
        )}
      </FormField>

      <FormField id="email" label="Email" error={errors.email}>
        {(props) => (
          <Input
            {...props}
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={handleChange}
            disabled={loading}
          />
        )}
      </FormField>

      <FormField id="phone" label="Phone (optional)" error={errors.phone}>
        {(props) => (
          <Input
            {...props}
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            value={values.phone}
            onChange={handleChange}
            disabled={loading}
          />
        )}
      </FormField>

      <FormField
        id="password"
        label="Password"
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

      <FormField id="confirmPassword" label="Confirm password" error={errors.confirmPassword}>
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

      {/* Public sign-up can only create Citizen accounts. Staff accounts are created by administrators. */}
      <FormField
        id="accountType"
        label="Account type"
        hint="Municipal staff accounts are created by an administrator."
      >
        {(props) => <Input {...props} value="Citizen" readOnly disabled />}
      </FormField>

      <Button type="submit" size="lg" className="w-full" loading={loading}>
        Create Account
      </Button>
    </form>
  );
}
