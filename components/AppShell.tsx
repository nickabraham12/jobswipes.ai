"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Inbox, Settings } from "lucide-react";
import type { ReactNode } from "react";

type NavItem = { href: string; label: string; icon: ReactNode };

const NAV: NavItem[] = [
  { href: "/campaigns", label: "Campaigns", icon: <LayoutGrid size={20} /> },
  { href: "/inbox", label: "Inbox", icon: <Inbox size={20} /> },
  { href: "/settings", label: "Settings", icon: <Settings size={20} /> },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

/**
 * The authenticated app shell. Desktop: a left sidebar with a "Sends today"
 * bar; mobile (<768px): the sidebar collapses to a fixed bottom tab bar.
 */
export function AppShell({
  children,
  unread = 0,
  sentToday = 0,
  dailyLimit = 25,
}: {
  children: ReactNode;
  unread?: number;
  sentToday?: number;
  dailyLimit?: number;
}) {
  const pathname = usePathname() ?? "";
  const pct = Math.min(100, Math.round((sentToday / Math.max(1, dailyLimit)) * 100));

  return (
    <div className="min-h-screen bg-paper-2">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-paper px-4 py-6 md:flex">
        <Link href="/campaigns" className="mb-8 px-2">
          <span className="font-display text-2xl text-purple">Job Swipe</span>
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-pill px-4 py-3 text-sm font-semibold transition ${
                isActive(pathname, item.href)
                  ? "bg-lavender text-purple"
                  : "text-body hover:bg-white"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.href === "/inbox" && unread > 0 ? (
                <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-orchid px-1.5 text-xs font-bold text-white">
                  {unread}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="mt-auto rounded-card border border-line bg-white p-4">
          <div className="label-mono mb-2">Sends today</div>
          <div className="mb-1 text-sm font-semibold text-ink">
            {sentToday} / {dailyLimit}
          </div>
          <div className="h-2 w-full overflow-hidden rounded-pill bg-line">
            <div className="h-full rounded-pill bg-purple" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </aside>

      {/* Content column */}
      <main className="md:pl-60">
        <div className="mx-auto w-full max-w-content px-4 pb-28 pt-6 md:px-8 md:pb-10">
          {children}
        </div>
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-paper md:hidden">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`relative flex flex-1 flex-col items-center gap-1 py-3 text-xs font-semibold ${
              isActive(pathname, item.href) ? "text-purple" : "text-body"
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.href === "/inbox" && unread > 0 ? (
              <span className="absolute right-6 top-2 h-2.5 w-2.5 rounded-full bg-orchid" />
            ) : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
