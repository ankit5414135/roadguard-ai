"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import Card from "@/components/ui/Card";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useToast } from "@/components/providers/ToastProvider";

const options = [
  { value: "light", label: "Light", description: "Bright interface for daytime use", icon: Sun },
  { value: "dark", label: "Dark", description: "Easier on the eyes in low light", icon: Moon },
  { value: "system", label: "System", description: "Match your device setting", icon: Monitor },
];

export default function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const toast = useToast();

  function handleChange(value) {
    setTheme(value);
    const label = options.find((option) => option.value === value).label;
    toast.success(`Theme set to ${label}.`);
  }

  return (
    <Card as="section">
      <h2 className="font-semibold">Appearance</h2>
      <p className="mt-1 text-sm text-muted">Choose how RoadGuard AI looks. Saved on this device.</p>

      {/* Real radio inputs give us keyboard support (arrow keys) for free */}
      <fieldset className="mt-4">
        <legend className="sr-only">Theme</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {options.map((option) => {
            const Icon = option.icon;
            return (
              <label
                key={option.value}
                className="flex cursor-pointer flex-col gap-2 rounded-lg border border-border p-4 transition-colors hover:bg-surface-muted has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand"
              >
                <input
                  type="radio"
                  name="theme"
                  value={option.value}
                  checked={theme === option.value}
                  onChange={() => handleChange(option.value)}
                  className="sr-only"
                />
                <Icon className="h-5 w-5 text-brand-strong" aria-hidden="true" />
                <span className="text-sm font-medium">{option.label}</span>
                <span className="text-xs text-muted">{option.description}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </Card>
  );
}
