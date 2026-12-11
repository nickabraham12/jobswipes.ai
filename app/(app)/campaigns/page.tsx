"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, patchJson } from "@/lib/client/api";
import { PillLink, Skeleton, StatTile, CountTile, TagPill, SendsToday } from "@/components/ui";

type Stats = {
  sent: number;
  replied: number;
  interested: number;
  newThisWeek: number;
  readyCount: number;
  jobsFound: number;
  decisionMakers: number;
};
type Campaign = {
  id: string;
  role: string;
  location: string | null;
  industry: string | null;
  posted_window: string;
  company_sizes: string[];
  require_recent_funding: boolean;
  require_headcount_growth: boolean;
  status: string;
  next_pull_at: string | null;
  last_pulled_at: string | null;
  stats: Stats;
};

/** A pull is in flight when an active campaign has never finished one yet. */
function isSearching(c: Campaign) {
  return c.status === "active" && !c.last_pulled_at;
}

/** M7 / D3 · Campaigns. */
export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [sends, setSends] = useState<{ sentToday: number; dailyLimit: number }>({ sentToday: 0, dailyLimit: 25 });

  async function load() {
    const d = await api<{ campaigns: Campaign[] }>("/api/campaigns");
    setCampaigns(d.campaigns);
  }
  useEffect(() => {
    load().catch(() => setCampaigns([]));
    api<{ sentToday: number; dailyLimit: number }>("/api/me")
      .then((m) => setSends({ sentToday: m.sentToday ?? 0, dailyLimit: m.dailyLimit ?? 25 }))
      .catch(() => {});
  }, []);

  // While any campaign is still running its first pull, poll so the
  // "Searching jobs" indicator clears (and the counts fill in) on its own.
  useEffect(() => {
    if (!campaigns?.some(isSearching)) return;
    const t = setInterval(() => load().catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [campaigns]);

  async function toggle(c: Campaign) {
    await patchJson(`/api/campaigns/${c.id}`, { status: c.status === "active" ? "paused" : "active" });
    load();
  }

  if (!campaigns) return <CampaignsSkeleton />;

  const totals = campaigns.reduce(
    (t, c) => ({
      newThisWeek: t.newThisWeek + c.stats.newThisWeek,
      sent: t.sent + c.stats.sent,
      replied: t.replied + c.stats.replied,
      interested: t.interested + c.stats.interested,
    }),
    { newThisWeek: 0, sent: 0, replied: 0, interested: 0 },
  );

  return (
    <div>
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] font-extrabold leading-tight text-ink md:text-[28px]">Campaigns</h1>
          <p className="mt-1 text-[14px] text-body md:text-[13px]">
            <span className="hidden md:inline">Each campaign is a role you&apos;re going after. </span>New roles are pulled in every 7 days.
          </p>
        </div>
        <PillLink href="/campaigns/new" className="shrink-0 md:hidden">
          + New
        </PillLink>
        <PillLink href="/campaigns/new" size="sm" className="hidden shrink-0 md:inline-flex">
          + New campaign
        </PillLink>
      </header>

      {/* Mobile: sends today card */}
      <SendsToday sent={sends.sentToday} limit={sends.dailyLimit} hint="Daily cap keeps your inbox out of spam. Resets at midnight." className="mb-4 md:hidden" />

      {/* Desktop: summary tiles */}
      <div className="mb-5 hidden grid-cols-2 gap-3 md:grid lg:grid-cols-4">
        <StatTile label="New roles this week" value={totals.newThisWeek} />
        <StatTile label="Sent" value={totals.sent} />
        <StatTile label="Replied" value={totals.replied} />
        <StatTile label="Interested" value={totals.interested} />
      </div>

      {campaigns.length === 0 ? (
        <div className="rounded-card border-[1.5px] border-line bg-white p-6 text-center">
          <h2 className="font-display text-xl font-extrabold text-ink">No campaigns yet</h2>
          <p className="mb-5 mt-1 text-[14px] text-body">Create your first campaign to start swiping.</p>
          <PillLink href="/campaigns/new">+ New campaign</PillLink>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
          {campaigns.map((c) => {
            const paused = c.status === "paused";
            const searching = isSearching(c);
            return (
              <article key={c.id} className={`flex flex-col rounded-card border-[1.5px] border-line bg-white ${paused ? "opacity-70" : ""}`}>
                <Link href={`/campaigns/${c.id}/deck`} className="block p-5 pb-4 text-ink">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-[22px] font-extrabold leading-tight text-ink md:text-[19px]">{c.role}</h2>
                    {paused ? (
                      <TagPill tone="blush">Paused</TagPill>
                    ) : searching ? (
                      <TagPill tone="butter" className="shrink-0 whitespace-nowrap">
                        <span className="mr-1.5 inline-block h-3 w-3 animate-spin rounded-full border-2 border-butter-line border-t-butter-ink align-[-1px]" />
                        Searching jobs
                      </TagPill>
                    ) : c.stats.newThisWeek > 0 ? (
                      <TagPill tone="mint">
                        +{c.stats.newThisWeek} <span className="hidden md:inline">new</span> this week
                      </TagPill>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[15px] text-body md:text-[13px]">{describe(c)}</p>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <CountTile value={c.stats.sent} label="Sent" />
                    <CountTile value={c.stats.replied} label="Replied" />
                    <CountTile value={c.stats.interested} label="Interested" />
                  </div>
                  <p className="mt-3 text-[13px] text-body md:text-[12px]">
                    <span className="font-semibold text-ink">{c.stats.jobsFound}</span> jobs found ·{" "}
                    <span className="font-semibold text-ink">{c.stats.decisionMakers}</span> decision makers ·{" "}
                    <span className="font-semibold text-ink">{c.stats.readyCount}</span> ready to swipe
                  </p>
                </Link>
                <footer className="hidden items-center justify-between border-t-[1.5px] border-line px-4 py-2.5 md:flex">
                  <span className="text-[12px] text-body">{paused ? "Paused · no new roles" : searching ? "Searching for jobs…" : `Next pull: ${nextPull(c.next_pull_at)}`}</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => toggle(c)} className="min-h-[36px] rounded-pill px-3 text-[12px] font-semibold text-brand hover:bg-blush">
                      {paused ? "Resume" : "Pause"}
                    </button>
                    <PillLink href={`/campaigns/${c.id}/deck`} size="sm" variant={paused ? "blush" : "primary"}>
                      Start swiping
                    </PillLink>
                  </div>
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function describe(c: Campaign) {
  const parts: string[] = [];
  parts.push(department(c.role));
  if (c.location) parts.push(c.location);
  if (c.company_sizes?.length) parts.push(`${c.company_sizes.join(", ")} employees`);
  if (c.require_recent_funding) parts.push("Raised in last 12 mo");
  if (c.require_headcount_growth) parts.push("Hiring plans");
  if (c.industry) parts.push(c.industry);
  return parts.join(" · ");
}

function department(role: string) {
  const r = role.toLowerCase();
  if (/market|growth|demand|brand|content/.test(r)) return "Marketing";
  if (/sales|account|revenue|sdr|bdr/.test(r)) return "Sales";
  if (/engineer|developer|software|data|devops/.test(r)) return "Engineering";
  if (/product|design|ux/.test(r)) return "Product";
  if (/finance|account/.test(r)) return "Finance";
  if (/people|hr|talent|recruit/.test(r)) return "People";
  return "Operations";
}

function nextPull(iso: string | null) {
  if (!iso) return "soon";
  const d = new Date(iso);
  if (d.getTime() <= Date.now()) return "due";
  return d.toLocaleDateString(undefined, { weekday: "short" });
}

/** Loading state that mirrors the real campaigns layout to avoid a content jump. */
function CampaignsSkeleton() {
  return (
    <div>
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <Skeleton className="h-8 w-40" />
          <Skeleton className="mt-2 h-4 w-64" />
        </div>
        <Skeleton className="h-9 w-28 rounded-pill" />
      </header>
      <Skeleton className="mb-4 h-20 w-full rounded-[18px] md:hidden" />
      <div className="mb-5 hidden grid-cols-2 gap-3 md:grid lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[72px] rounded-[18px]" />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-card border-[1.5px] border-line bg-white p-5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-4 w-28" />
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Skeleton className="h-14 rounded-[14px]" />
              <Skeleton className="h-14 rounded-[14px]" />
              <Skeleton className="h-14 rounded-[14px]" />
            </div>
            <Skeleton className="mt-4 h-4 w-52" />
          </div>
        ))}
      </div>
    </div>
  );
}
