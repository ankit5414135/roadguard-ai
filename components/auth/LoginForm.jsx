"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import FormField from "@/components/ui/FormField";
import Input from "@/components/ui/Input";
import PasswordInput from "@/components/ui/PasswordInput";
import { getFieldErrors, loginSchema } from "@/lib/validators";
import { DEMO_PASSWORD, demoAccounts } from "@/lib/demoAccounts.mjs";

const notices = {
  signedOut: "You have been signed out.",
  reset: "Password updated. Sign in with your new password.",
  ended: "Your session ended because your account is no longer active.",
  sessions: "You were signed out because the password changed or someone chose to sign out everywhere. Please sign in again.",
};

// Maps the error code from auth.js to a message people can understand.
function getLoginErrorMessage(code) {
  if (code === "rate_limited") return "Too many sign-in attempts. Please wait 15 minutes and try again.";
  if (code === "account_disabled") return "This account has been disabled. Please contact an administrator.";
  if (code === "credentials") return "Invalid email or password.";
  return "We could not sign you in right now. Please try again.";
}

export default function LoginForm({ callbackUrl, notice, showDemo }) {
  const router = useRouter();
  const [values, setValues] = useState({ email: "", password: "", remember: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loadingKey, setLoadingKey] = useState(null); // "form" or a demo account email

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    setValues((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  // Shared by the normal form and the demo buttons.
  async function signInWith(credentials, key) {
    setLoadingKey(key);
    setFormError("");

    const result = await signIn("credentials", {
      email: credentials.email,
      password: credentials.password,
      remember: String(Boolean(credentials.remember)),
      redirect: false, // we redirect ourselves so we can show errors on this page
    });

    if (result?.error) {
      setFormError(getLoginErrorMessage(result.code));
      setLoadingKey(null);
      return;
    }

    router.push(callbackUrl);
    router.refresh(); // reload server data now that we have a session
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(getFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    await signInWith(values, "form");
  }

  const busy = loadingKey !== null;

  return (
    <div className="space-y-5">
      {notices[notice] && <Alert tone="success">{notices[notice]}</Alert>}
      {formError && <Alert tone="error">{formError}</Alert>}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
              disabled={busy}
            />
          )}
        </FormField>

        <FormField id="password" label="Password" error={errors.password}>
          {(props) => (
            <PasswordInput
              {...props}
              name="password"
              autoComplete="current-password"
              placeholder="Your password"
              value={values.password}
              onChange={handleChange}
              disabled={busy}
            />
          )}
        </FormField>

        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="remember"
              checked={values.remember}
              onChange={handleChange}
              className="h-4 w-4 accent-[var(--brand)]"
            />
            Remember me
          </label>
          <Link href="/forgot-password" className="text-sm font-medium text-brand hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" className="w-full" loading={loadingKey === "form"} disabled={busy}>
          Sign In
        </Button>
        <p className="text-xs text-muted">
          Without &quot;Remember me&quot; you stay signed in for 24 hours. With it, up to 30 days.
        </p>
      </form>

      <div className="mt-5 rounded-lg border border-border p-4 text-center">
        <p className="text-sm font-medium">New here?</p>
        <p className="mt-0.5 text-xs text-muted">Anyone can create their own free account to report road problems.</p>
        <Link
          href="/register"
          className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-lg border border-brand text-sm font-semibold text-brand hover:bg-brand/10"
        >
          Create your account
        </Link>
      </div>

      {showDemo && (
        <section aria-label="Demo accounts" className="rounded-lg border border-dashed border-border p-4">
          <h2 className="text-sm font-semibold">Demo accounts</h2>
          <p className="mt-1 text-xs text-muted">
            For testing only. Created by <code className="font-mono">npm run seed</code>. They share one public
            demo password and must never be used in production.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 [&>*:last-child:nth-child(odd)]:col-span-2">
            {demoAccounts.map((account) => (
              <Button
                key={account.email}
                type="button"
                variant="secondary"
                size="sm"
                loading={loadingKey === account.email}
                disabled={busy}
                onClick={() => signInWith({ email: account.email, password: DEMO_PASSWORD }, account.email)}
              >
                {account.label}
              </Button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
