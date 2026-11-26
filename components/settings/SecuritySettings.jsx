"use client";

import { useState } from "react";
import { Download, LogOut } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

// Sign out everywhere (with a confirm step) and download a copy of your data.
export default function SecuritySettings() {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOutAll() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/me/sessions", { method: "DELETE" });
      if (!response.ok) throw new Error();
      window.location.assign("/dashboard"); // this sign-in is now invalid too: the app sends you to the login page
      return;
    } catch { setError("Could not sign you out everywhere. Please try again."); setConfirm(false); }
    setBusy(false);
  }

  return (
    <Card as="section" id="security" data-testid="security-card">
      <h2 className="font-semibold">Security and your data</h2>
      <div className="mt-4 space-y-5">
        <div>
          <h3 className="text-sm font-medium">Sign out on all devices</h3>
          <p className="mt-1 text-sm text-muted">Use this if you left yourself signed in on a shared or lost device. Every sign-in stops working, including this one.</p>
          {error && <Alert tone="error" className="mt-2">{error}</Alert>}
          {confirm ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm">Sign out everywhere?</span>
              <Button onClick={signOutAll} loading={busy} data-testid="confirm-signout-all"><LogOut className="h-4 w-4" aria-hidden="true" /> Yes, sign out</Button>
              <Button variant="ghost" onClick={() => setConfirm(false)} disabled={busy}>Cancel</Button>
            </div>
          ) : (
            <Button className="mt-3" variant="secondary" onClick={() => setConfirm(true)} data-testid="signout-all"><LogOut className="h-4 w-4" aria-hidden="true" /> Sign out on all devices</Button>
          )}
        </div>
        <div className="border-t border-border pt-5">
          <h3 className="text-sm font-medium">Download my data</h3>
          <p className="mt-1 text-sm text-muted">A JSON file with your details, your complaints, tickets assigned to you and your notifications. It never includes password data.</p>
          <Button plain href="/api/me/export" download variant="secondary" className="mt-3" data-testid="export"><Download className="h-4 w-4" aria-hidden="true" /> Download my data</Button>
        </div>
      </div>
    </Card>
  );
}
