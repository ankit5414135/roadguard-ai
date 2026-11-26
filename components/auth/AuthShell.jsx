import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import Logo from "@/components/layout/Logo";
import ThemeToggle from "@/components/ui/ThemeToggle";

const highlights = [
  "Role-based access for officers, field teams and citizens",
  "Every status change recorded in a timeline",
  "Passwords stored only as secure hashes",
];

// The two-column layout shared by login, register, forgot-password and reset-password.
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel: hidden on phones and tablets */}
      <aside className="relative hidden flex-col justify-between bg-sidebar p-10 text-white lg:flex">
        <Link href="/" aria-label="RoadGuard AI home">
          <Logo onDark />
        </Link>

        <div>
          <h2 className="text-3xl font-semibold tracking-tight">
            Smarter Roads.
            <br />
            <span className="text-brand">Safer Cities.</span>
          </h2>
          <ul className="mt-8 space-y-4">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-slate-300">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-500">Portfolio project. All data is simulated.</p>
      </aside>

      <main className="flex flex-col px-6 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="RoadGuard AI home" className="lg:invisible">
            <Logo />
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
