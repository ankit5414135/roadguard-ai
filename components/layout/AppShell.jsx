"use client";

import { useState } from "react";
import Sidebar from "./Sidebar";
import MobileNav from "./MobileNav";
import Header from "./Header";
import ChatWidget from "@/components/chat/ChatWidget";

// Wraps every dashboard page. The only place that remembers if the mobile menu is open.
export default function AppShell({ user, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      {/* Lets keyboard users jump past the navigation */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>

      <Sidebar role={user.role} />
      <MobileNav role={user.role} open={mobileOpen} onClose={() => setMobileOpen(false)} />

      {/* lg:pl-64 leaves room for the fixed 16rem (w-64) sidebar */}
      <div className="lg:pl-64">
        <Header user={user} onMenuClick={() => setMobileOpen(true)} />
        <main id="main" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
      <ChatWidget firstName={(user.name || "").split(" ")[0] || "there"} />
    </div>
  );
}
