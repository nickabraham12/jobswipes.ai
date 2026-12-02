"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { BadgeCheck, Building2, Paperclip, Pencil, X, Send, Keyboard } from "lucide-react";
import { api, postJson } from "@/lib/client/api";
import { SwipeCard } from "@/components/SwipeCard";
import { PillButton, PillLink, Card, Spinner, MonoLabel } from "@/components/ui";

type DeckCard = {
  id: string;
  contact_name: string;
  contact_title: string;
  contact_rule: string;
  angle: string;
  draft_subject: string;
  draft_body: string;
  signals: { line: string }[] | null;
  job_title: string;
  company_name: string;
  company_website: string | null;
  job_url: string | null;
  posted_at: string | null;
  employees: number | null;
  revenue_range: string | null;
  last_funding: { round: string; date: string } | null;
  one_year_growth: number | null;
  news: { headline: string; date: string }[] | null;
  attach_resume: boolean;
};

const RULE_LABEL: Record<string, string> = {
  hiring_team: "On the hiring team",
  team_leader: "Leads the team",
  most_senior: "Most senior",
};
const ANGLE_LABEL: Record<string, string> = {
  funding: "Funding",
  news: "News",
  common_ground: "Common ground",
  proof: "Proof",
  short: "Short and direct",
};

type DeckStats = { jobsFound: number; decisionMakers: number; readyCount: number };

export default function DeckPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [cards, setCards] = useState<DeckCard[] | null>(null);
  const [i, setI] = useState(0);
  const [limitReached, setLimitReached] = useState(false);
  const [sentToday, setSentToday] = useState(0);
  const [limit, setLimit] = useState(25);
  const [err, setErr] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [stats, setStats] = useState<DeckStats | null>(null);

  useEffect(() => {
    api<{
      cards: DeckCard[];
      building: boolean;
      stats: DeckStats;
      dailyLimitReached: boolean;
      sentToday: number;
      dailyLimit: number;
    }>(`/api/campaigns/${id}/deck`)
      .then((d) => {
        setCards(d.cards);
        setBuilding(d.building);
        setStats(d.stats);
        setLimitReached(d.dailyLimitReached);
        setSentToday(d.sentToday);
        setLimit(d.dailyLimit);
      })
      .catch(() => setCards([]));
  }, [id]);

  if (!cards) return <Spinner label="Finding decision makers…" />;

  const card = cards[i];
  const remaining = Math.max(0, cards.length - i);

  async function pass() {
    if (!card) return;
    await postJson(`/api/matches/${card.id}/pass`).catch(() => {});
    setI((n) => n + 1);
  }
  async function send() {
    if (!card) return;
    try {
      await postJson(`/api/matches/${card.id}/send`, { subject: card.draft_subject, body: card.draft_body });
      setSentToday((n) => n + 1);
      setI((n) => n + 1);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (!card) {
    return <EmptyDeck caughtUp={cards.length > 0} building={building} stats={stats} />;
  }

  return (
    <div>
      <header className="mb-4 flex items-center justify-between">
        <Link href="/campaigns" className="text-sm text-body">
          ← Campaigns
        </Link>
        <MonoLabel>
          {sentToday}/{limit} sent today
        </MonoLabel>
      </header>

      {stats ? (
        <div className="mb-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-body">
          <span>
            <span className="font-semibold text-ink">{stats.jobsFound}</span> jobs found
          </span>
          <span>
            <span className="font-semibold text-ink">{stats.decisionMakers}</span> decision makers
          </span>
          <span>
            <span className="font-semibold text-ink">{remaining}</span> left to swipe
          </span>
        </div>
      ) : null}

      {limitReached ? (
        <Card className="mb-4 bg-butter text-center text-butter-ink">
          {limit} sent today. Back tomorrow.
        </Card>
      ) : null}
      {err ? <Card className="mb-4 bg-butter text-center text-butter-ink">{err}</Card> : null}

      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <SwipeCard onPass={pass} onSend={send} disabledSend={limitReached}>
          <article className="rounded-card border-[1.5px] border-line bg-white p-6">
            <div className="mb-3 flex items-center justify-between">
              <span className="rounded-pill bg-lavender px-3 py-1 text-xs font-semibold text-purple">
                {ANGLE_LABEL[card.angle] ?? card.angle}
              </span>
              <MonoLabel>Job posted {postedAgo(card.posted_at)}</MonoLabel>
            </div>

            <h1 className="text-2xl">{card.company_name}</h1>
            <p className="mb-4 text-body">{card.job_title}</p>

            {card.signals && card.signals[0] ? (
              <p className="mb-4 rounded-card bg-paper-2 px-4 py-3 text-sm text-ink">
                Why now: {card.signals[0].line}
              </p>
            ) : null}

            <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-ink">{card.contact_name}</span>
              <span className="text-body">· {card.contact_title}</span>
              <span className="rounded-pill bg-lavender px-2 py-0.5 text-xs font-semibold text-purple">
                {RULE_LABEL[card.contact_rule] ?? card.contact_rule}
              </span>
            </div>

            <div className="mb-4 flex items-center gap-2 text-sm text-mint-ink">
              <BadgeCheck size={16} /> Email verified
            </div>

            <div className="rounded-card border border-line bg-paper px-4 py-3">
              <div className="mb-1 text-sm font-semibold lowercase text-ink">{card.draft_subject}</div>
              <p className="whitespace-pre-line text-sm text-body">{card.draft_body}</p>
            </div>

            {card.attach_resume ? (
              <div className="mt-3 flex items-center gap-2 text-sm text-body">
                <Paperclip size={14} /> Resume attached
              </div>
            ) : null}
          </article>
        </SwipeCard>

        {/* Desktop company panel */}
        <aside className="hidden md:block">
          <CompanyPanel card={card} />
        </aside>
      </div>

      <div className="mt-6 flex items-center justify-center gap-4">
        <PillButton variant="secondary" onClick={pass}>
          <X size={18} /> Pass
        </PillButton>
        <PillLink href={`/matches/${card.id}/edit`} variant="ghost">
          <Pencil size={16} /> Edit
        </PillLink>
        <PillButton onClick={send} disabled={limitReached}>
          <Send size={18} /> Send
        </PillButton>
      </div>

      <p className="mt-4 flex items-center justify-center gap-2 text-xs text-body">
        <Keyboard size={14} /> ← pass · → or E send
      </p>

      <div className="mt-4 md:hidden">
        <CompanyPanel card={card} />
      </div>
    </div>
  );
}

function CompanyPanel({ card }: { card: DeckCard }) {
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2 text-purple">
        <Building2 size={18} />
        <span className="font-semibold">{card.company_name}</span>
      </div>
      <dl className="space-y-2 text-sm">
        <Row label="Employees" value={card.employees ? String(card.employees) : "—"} />
        <Row label="Revenue" value={card.revenue_range ?? "—"} />
        <Row
          label="Funding"
          value={card.last_funding ? `${card.last_funding.round}` : "—"}
        />
        <Row
          label="1-yr growth"
          value={card.one_year_growth != null ? `${Math.round(card.one_year_growth * 100)}%` : "—"}
        />
      </dl>
      {card.news && card.news[0] ? (
        <p className="mt-3 border-t border-line pt-3 text-sm text-body">{card.news[0].headline}</p>
      ) : null}
      {card.job_url ? (
        <a href={card.job_url} target="_blank" rel="noreferrer" className="mt-3 block text-sm">
          View job post
        </a>
      ) : null}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-body">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}

function EmptyDeck({
  caughtUp,
  building,
  stats,
}: {
  caughtUp: boolean;
  building: boolean;
  stats: DeckStats | null;
}) {
  // The pull has finished but produced nothing to swipe.
  const noResults = !caughtUp && !building && (stats?.readyCount ?? 0) === 0;
  const foundJobsButNoContacts = noResults && (stats?.jobsFound ?? 0) > 0;

  let title: string;
  let message: string;
  if (caughtUp) {
    title = "All caught up";
    message = "You've gone through every ready card. New roles arrive on the next weekly pull.";
  } else if (building) {
    title = "Finding your first jobs";
    message = "We're pulling live posts and finding decision makers. Check back shortly.";
  } else if (foundJobsButNoContacts) {
    title = "No decision makers yet";
    message = `We found ${stats!.jobsFound} job${stats!.jobsFound === 1 ? "" : "s"} but couldn't confirm a reachable decision maker for them. Try a broader role or location.`;
  } else {
    title = "No results found";
    message =
      "No live job posts matched this search. Try a broader role (for example \"Sales Development Representative\"), a wider location, or a longer posting window.";
  }

  return (
    <div className="mx-auto max-w-md pt-16 text-center">
      <h1 className="mb-2 text-2xl">{title}</h1>
      <p className="mb-6 text-body">{message}</p>
      <div className="flex justify-center gap-3">
        <PillLink href="/campaigns">Back to campaigns</PillLink>
        {noResults ? (
          <PillLink href="/campaigns/new" variant="ghost">
            New campaign
          </PillLink>
        ) : null}
      </div>
    </div>
  );
}

function postedAgo(iso: string | null) {
  if (!iso) return "recently";
  const days = Math.round((Date.now() - Date.parse(iso)) / 86400000);
  return days <= 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
}
