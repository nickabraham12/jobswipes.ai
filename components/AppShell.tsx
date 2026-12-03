"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Brand, SendsToday } from "@/components/ui";

type NavItem = { href: string; label: string; icon: ReactNode };

/* Inline stroke icons (no emoji), matching the wireframe tab bar. */
const IconCampaigns = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="3" width="12" height="18" rx="2.5" />
  </svg>
);
const IconInbox = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 13h4l2 3h4l2-3h4" />
    <path d="M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6l2-8Z" />
  </svg>
);
const IconSettings = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);

const NAV: NavItem[] = [
  { href: "/campaigns", label: "Campaigns", icon: IconCampaigns },
  { href: "/inbox", label: "Inbox", icon: IconInbox },
  { href: "/settings", label: "Settings", icon: IconSettings },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

/**
 * Authenticated app shell (wireframes D3–D7 / M7–M14).
 * Desktop ≥768px: 240px left sidebar (brand, nav pills, SENDS TODAY card at
 * the bottom) + content column max 1180px. Mobile: fixed bottom tab bar with
 * Campaigns / Inbox / Settings, and content padded so pinned CTAs clear it.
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
  // Full-bleed screens (deck, conversation, review) hide the mobile tab bar.
  const immersive =
    /^\/campaigns\/[^/]+\/deck/.test(pathname) || /^\/matches\//.test(pathname) || /^\/inbox\/[^/]+/.test(pathname) || pathname === "/campaigns/new";

  return (
    <div className="min-h-screen bg-paper-2">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r-[1.5px] border-line bg-paper px-4 pb-5 pt-7 md:flex">
        <Link href="/campaigns" className="mb-8 px-3">
          <Brand />
        </Link>
        <nav className="flex flex-col gap-1.5">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[44px] items-center gap-3 rounded-pill px-4 text-[15px] font-semibold transition-colors duration-150 ${
                  active ? "bg-blush text-brand" : "text-ink hover:bg-paper-2"
                }`}
              >
                <span className={active ? "text-brand" : "text-body"}>{item.icon}</span>
                <span>{item.label}</span>
                {item.href === "/inbox" && unread > 0 ? (
                  <span className="ml-auto inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-pill bg-accent px-1.5 font-mono text-[11px] font-semibold text-white">
                    {unread}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
        <SendsToday sent={sentToday} limit={dailyLimit} className="mt-auto" />
      </aside>

      {/* Content column */}
      <main className="md:pl-60">
        <div className={`mx-auto w-full max-w-content px-5 pt-6 sm:px-6 md:px-7 md:pb-12 md:pt-8 lg:px-10 lg:pt-10 ${immersive ? "pb-6" : "pb-28"}`}>{children}</div>
      </main>

      {/* Mobile bottom tab bar */}
      {!immersive ? (
        <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t-[1.5px] border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex min-h-[64px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                  active ? "text-ink" : "text-body"
                }`}
              >
                <span className={active ? "text-brand" : "text-ink"}>{item.icon}</span>
                <span>{item.label}</span>
                {item.href === "/inbox" && unread > 0 ? <span className="absolute right-[30%] top-3 h-2 w-2 rounded-full bg-accent" /> : null}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
