"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe } from "lucide-react";
import { getNavigationForRole } from "@/lib/navigation";
import Logo from "./Logo";

// The actual sidebar content. Exported so the mobile menu can reuse it.
export function SidebarContent({ role, onNavigate }) {
  const pathname = usePathname(); // current URL, used to highlight the active link
  const navigationGroups = getNavigationForRole(role); // only what this role may open

  return (
    <div className="flex h-full flex-col bg-sidebar text-slate-300">
      <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-5">
        <Link href="/" aria-label="RoadGuard AI home" onClick={onNavigate}>
          <Logo onDark />
        </Link>
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4">
        {navigationGroups.map((group) => (
          <div key={group.title} className="mb-5">
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href || pathname.startsWith(item.href + "/");

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-white/10 text-white"
                        : "text-slate-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${isActive ? "text-brand" : ""}`}
                      aria-hidden="true"
                    />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-2 border-t border-white/10 p-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
        >
          <Globe className="h-5 w-5" aria-hidden="true" />
          Back to website
        </Link>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-xs text-slate-400">
          <p className="font-medium text-slate-200">Demo environment</p>
          <p className="mt-1">All data in this project is simulated.</p>
        </div>
      </div>
    </div>
  );
}

// Desktop sidebar: fixed on the left, hidden below the "lg" breakpoint.
export default function Sidebar({ role }) {
  return (
    <aside className="print:hidden fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
      <SidebarContent role={role} />
    </aside>
  );
}
