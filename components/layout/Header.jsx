"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, Search } from "lucide-react";
import { allNavItems } from "@/lib/navigation";
import ThemeToggle from "@/components/ui/ThemeToggle";
import UserMenu from "./UserMenu";
import GlobalSearch from "./GlobalSearch";
import NotificationBell from "./NotificationBell";

// Top bar. It only contains controls that work today.
export default function Header({ user, onMenuClick }) {
  const pathname = usePathname();
  const currentPage = allNavItems.find(
    (item) => pathname === item.href || pathname.startsWith(item.href + "/")
  );

  return (
    <header className="print:hidden sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur sm:px-6 lg:px-8">
      {/* Hamburger: only visible on mobile/tablet */}
      <button
        onClick={onMenuClick}
        aria-label="Open menu"
        className="rounded-lg p-2 text-muted hover:bg-surface-muted lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <p className="text-sm font-medium text-muted">
        {currentPage ? currentPage.label : "RoadGuard AI"}
      </p>

      <div className="ml-auto flex w-full max-w-sm items-center justify-end gap-2 md:ml-auto md:max-w-none md:flex-1">
        <GlobalSearch />
        {/* phones: the search box is on the results page */}
        <Link href="/search" aria-label="Search" className="rounded-lg p-2 text-muted hover:bg-surface-muted md:hidden"><Search className="h-5 w-5" aria-hidden="true" /></Link>
        <NotificationBell />
        <ThemeToggle />
        <UserMenu user={user} />
      </div>
    </header>
  );
}
