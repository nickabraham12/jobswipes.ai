"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { api, postJson, patchJson } from "@/lib/client/api";
import { SwipeCard } from "@/components/SwipeCard";
import { PillButton, PillLink, Spinner, Skeleton, CircleButton, Avatar, TagPill, KeyCap } from "@/components/ui";
import { SendIcon } from "@/components/AuthForm";
import { CompanyPanel, OrgPanel, RULE_LABEL, postedAgo, type DeckCard } from "@/components/CompanyPanel";
import { safeExternalUrl } from "@/lib/safe-url";

type DeckStats = { jobsFound: number; decisionMakers: number; readyCount: number };
type CampaignMeta = { role: string; location: string | null; industry: string | null };

/** M8 / D5 · Swipe deck. */
export default function DeckPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [cards, setCards] = useState<DeckCard[] | null>(null);
  const [i, setI] = useState(0);
  const [limitReached, setLimitReached] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [stats, setStats] = useState<DeckStats | null>(null);
  const [meta, setMeta] = useState<CampaignMeta | null>(null);
  const [busy, setBusy] = useState(false);
  // Desktop inline edit state for the current card.
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  useEffect(() => {
    api<{ cards: DeckCard[]; building: boolean; stats: DeckStats; dailyLimitReached: boolean; sentToday: number; dailyLimit: number }>(
      `/api/campaigns/${id}/deck`,
    )
      .then((d) => {
        setCards(d.cards);
        setBuilding(d.building);
        setStats(d.stats);
        setLimitReached(d.dailyLimitReached);
      })
      .catch(() => setCards([]));
    api<{ campaign: CampaignMeta }>(`/api/campaigns/${id}`)
      .then((d) => setMeta(d.campaign))
      .catch(() => {});
  }, [id]);

  const card = cards?.[i];
  useEffect(() => {
    if (card) {
      setSubject(card.draft_subject ?? "");
      setBody(card.draft_body ?? "");
    }
  }, [card]);

  if (!cards) return <DeckSkeleton />;

  const remaining = Math.max(0, cards.length - i);

  async function pass() {
    if (!card) return;
    await postJson(`/api/matches/${card.id}/pass`).catch(() => {});
    setI((n) => n + 1);
  }
  async function saveDraft() {
    if (!card) return;
    if (subject !== card.draft_subject || body !== card.draft_body) {
      await patchJson(`/api/matches/${card.id}`, { draft_subject: subject, draft_body: body }).catch(() => {});
      card.draft_subject = subject;
      card.draft_body = body;
    }
  }
  async function send() {
    if (!card || busy) return;
    const matchId = card.id;
    setBusy(true);
    setErr(null);
    try {
      await saveDraft();
      await postJson(`/api/matches/${matchId}/send`, { subject, body });
      // The actual delivery runs on the worker (Unipile). Confirm it really
      // left before we drop the card, so a send can never vanish silently.
      const outcome = await confirmSend(matchId);
      if (outcome.state === "failed") {
        setErr(friendlySendError(outcome.reason ?? ""));
        return; // keep the card so the user can retry after fixing their inbox
      }
      setI((n) => n + 1);
    } catch (e) {
      setErr(friendlySendError((e as Error).message));
    } finally {
      setBusy(false);
    }
  }
  async function rewrite() {
    if (!card || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await postJson<{ subject: string; body: string }>(`/api/matches/${card.id}/rewrite`);
      setSubject(r.subject);
      setBody(r.body);
      card.draft_subject = r.subject;
      card.draft_body = r.body;
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const first = card ? card.contact_name.split(" ")[0] : "";

  return (
    <div>
      {/* Header */}
      <header className="mb-4 flex items-center gap-3 md:mb-5">
        <button
          type="button"
          onClick={() => router.push("/campaigns")}
          aria-label="Back to campaigns"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-ink md:h-8 md:w-8 md:rounded-full md:border-[1.5px] md:border-line md:bg-white"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[24px] font-extrabold leading-tight text-ink md:text-[22px]">{meta?.role ?? "Deck"}</h1>
          <p className="text-[14px] text-body md:text-[12px]">
            {remaining} new match{remaining === 1 ? "" : "es"}
            <span className="hidden md:inline">
              {meta?.industry ? ` · ${meta.industry}` : ""}
              {meta?.location ? ` · ${meta.location}` : ""}
            </span>
          </p>
        </div>
        <Link
          href={`/campaigns/${id}/edit`}
          aria-label="Campaign filters"
          className="inline-flex h-11 w-11 items-center justify-center rounded-[14px] border-[1.5px] border-line bg-white text-ink md:hidden"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
        </Link>
        <div className="hidden items-center gap-3 text-[12px] text-body md:flex">
          <span className="flex items-center gap-1.5">
            <KeyCap>←</KeyCap> Pass
          </span>
          <span className="flex items-center gap-1.5">
            <KeyCap>→</KeyCap> Send
          </span>
          <span className="flex items-center gap-1.5">
            <KeyCap>E</KeyCap> Edit
          </span>
        </div>
      </header>

      {limitReached ? <div className="mb-4 rounded-[16px] bg-butter px-4 py-3 text-center text-sm text-butter-ink">Daily limit reached. Back tomorrow.</div> : null}
      {err ? <div className="mb-4 rounded-[16px] bg-butter px-4 py-3 text-center text-sm text-butter-ink">{err}</div> : null}

      {!card ? (
        <EmptyDeck caughtUp={cards.length > 0} building={building} stats={stats} />
      ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="md:mx-auto md:max-w-[680px] lg:mx-0 lg:max-w-none">
            <SwipeCard onPass={pass} onSend={send} onEdit={() => router.push(`/matches/${card.id}/edit`)} disabledSend={limitReached || busy}>
              <article className="rounded-[26px] border-[1.5px] border-line bg-white p-5 shadow-[0_10px_30px_rgba(27,26,31,0.06)] md:p-5">
                {/* Top: company · city · mode */}
                <div className="label-mono !text-[12px] !tracking-[0.1em] !text-ink">{[card.company_name, card.job_location].filter(Boolean).join(" · ")}</div>
                <h2 className="mt-1 font-display text-[26px] font-extrabold leading-tight text-ink md:text-[22px]">{card.job_title}</h2>
                <p className="mt-1 text-[15px] text-body md:text-[13px]">
                  Job posted {postedAgo(card.posted_at)}
                  {card.last_funding?.round ? ` · Raised ${card.last_funding.round}` : ""}
                  {safeExternalUrl(card.job_url) ? (
                    <span className="hidden md:inline">
                      {" · "}
                      <a href={safeExternalUrl(card.job_url)} target="_blank" rel="noreferrer" className="underline">
                        View job post
                      </a>
                    </span>
                  ) : null}
                </p>
                <Link href={`/matches/${card.id}/company`} className="mt-1 inline-flex min-h-[44px] items-center text-[15px] font-semibold text-brand md:hidden">
                  Company details ›
                </Link>

                <div className="my-3 h-px bg-line md:my-4" />

                {/* Mobile contact block */}
                <div className="md:hidden">
                  <div className="flex items-center gap-4">
                    <Avatar size={60} name={card.contact_name} />
                    <div className="min-w-0">
                      <div className="truncate text-[19px] font-semibold text-ink">{card.contact_name}</div>
                      <div className="truncate text-[15px] text-body">{card.contact_title}</div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <TagPill tone="brand" className="!py-1.5 !text-[13px]">
                      {RULE_LABEL[card.contact_rule] ?? card.contact_rule}
                    </TagPill>
                    {card.email_status === "valid" || !card.email_status ? (
                      <TagPill tone="outline" className="!py-1.5 !text-[13px]">
                        Email verified
                      </TagPill>
                    ) : null}
                    {safeExternalUrl(card.contact_linkedin_url) ? (
                      <a href={safeExternalUrl(card.contact_linkedin_url)} target="_blank" rel="noreferrer">
                        <TagPill tone="outline" className="!py-1.5 !text-[13px]">
                          LinkedIn
                        </TagPill>
                      </a>
                    ) : null}
                  </div>

                  <Link href={`/matches/${card.id}/edit`} className="mt-4 block rounded-[18px] bg-paper-2 px-4 py-4 text-ink">
                    <div className="flex items-center justify-between">
                      <span className="label-mono !text-[12px] !text-ink">Draft message</span>
                      <span className="text-[14px] font-semibold text-brand">Tap to edit</span>
                    </div>
                    <div className="mt-2 text-[16px] font-semibold text-ink">{card.draft_subject}</div>
                    <p className="mt-1.5 line-clamp-5 whitespace-pre-line text-[15px] leading-relaxed text-body">{card.draft_body}</p>
                  </Link>
                  {card.attach_resume ? (
                    <span className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-pill border-[1.5px] border-line bg-white px-4 text-[15px] font-medium text-ink">
                      <DocIcon /> Resume attached
                    </span>
                  ) : null}
                </div>

                {/* Desktop contact + inline editable draft */}
                <div className="hidden md:block">
                  <div className="flex items-center gap-3 rounded-[16px] bg-paper-2 px-4 py-3">
                    <Avatar size={40} name={card.contact_name} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-semibold text-ink">{card.contact_name}</div>
                      <div className="truncate text-[12px] text-body">{card.contact_title}</div>
                    </div>
                    <TagPill tone="brand">{RULE_LABEL[card.contact_rule] ?? card.contact_rule}</TagPill>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <span className="label-mono">Draft email</span>
                    <span className="text-[11px] text-body">Edit right here</span>
                  </div>
                  <input
                    className="mt-2 !min-h-[44px] !rounded-[14px] !px-4 !py-2.5 text-[14px] font-semibold"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    onBlur={saveDraft}
                  />
                  <textarea
                    className="mt-2 !min-h-[150px] !rounded-[14px] !px-4 !py-3 text-[14px] leading-relaxed"
                    rows={6}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    onBlur={saveDraft}
                  />
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {card.attach_resume ? (
                      <span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-pill border-[1.5px] border-line bg-white px-3 text-[12px] font-semibold text-ink">
                        <DocIcon size={13} /> Resume attached
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={rewrite}
                      disabled={busy}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-pill bg-blush px-3 text-[12px] font-semibold text-brand disabled:opacity-50"
                    >
                      {busy ? <Spinner /> : "Rewrite with AI"}
                    </button>
                  </div>
                </div>
              </article>
            </SwipeCard>

            {/* Mobile circular actions */}
            <div className="mt-6 flex items-center justify-center gap-5 md:hidden">
              <CircleButton size={72} onClick={pass} aria-label="Pass">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </CircleButton>
              <CircleButton size={56} onClick={() => router.push(`/matches/${card.id}/edit`)} aria-label="Edit">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </CircleButton>
              <CircleButton size={72} variant="primary" onClick={send} disabled={limitReached || busy} aria-label={`Send to ${first}`}>
                <SendIcon size={24} />
              </CircleButton>
            </div>
            <p className="mt-3 text-center text-[13px] text-body md:hidden">Swipe left to pass · right to send</p>

            {/* Desktop pill actions */}
            <div className="mt-5 hidden items-center justify-center gap-3 md:flex">
              <PillButton variant="secondary" onClick={pass}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
                Pass
              </PillButton>
              <PillButton onClick={send} disabled={limitReached || busy}>
                <SendIcon /> Send to {first}
              </PillButton>
            </div>
          </div>

          {/* Desktop company panel */}
          <aside className="mt-6 hidden md:mx-auto md:grid md:max-w-[680px] md:grid-cols-2 md:gap-4 lg:mx-0 lg:mt-0 lg:flex lg:max-w-none lg:flex-col">
            <CompanyPanel card={card} />
            <OrgPanel card={card} />
          </aside>
        </div>
      )}
    </div>
  );
}

/**
 * Poll a queued send until the worker records the outcome. Delivery failures
 * (e.g. a disconnected inbox) come back near-instantly, so a few short polls
 * catch them; if it's still in flight we advance optimistically.
 */
async function confirmSend(matchId: string): Promise<{ state: string; reason?: string }> {
  for (let n = 0; n < 8; n++) {
    await new Promise((r) => setTimeout(r, 600));
    try {
      const { match } = await api<{ match: { state: string; fail_reason: string | null } }>(`/api/matches/${matchId}`);
      if (match.state === "sent") return { state: "sent" };
      if (match.state === "failed") return { state: "failed", reason: match.fail_reason ?? "" };
    } catch {
      // transient fetch error - keep polling
    }
  }
  return { state: "queued" };
}

/** Turn a raw send/provider error into something a job seeker can act on. */
function friendlySendError(msg: string): string {
  if (/inactive_subscription|invalid_authorization|unauthorized|\b401\b|\b403\b/i.test(msg)) {
    return "Your connected inbox is temporarily unavailable, so this email wasn't sent. Reconnect your email in Settings, then try again.";
  }
  if (/inbox not connected/i.test(msg)) return "Connect your email inbox in Settings before sending.";
  if (/daily send limit/i.test(msg)) return "You've hit today's send limit. Back tomorrow.";
  if (/already sent/i.test(msg)) return "You've already emailed this contact.";
  if (/not ready/i.test(msg)) return "This card isn't ready to send yet.";
  return msg || "Couldn't send this email. Please try again.";
}

function DocIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
    </svg>
  );
}

function EmptyDeck({ caughtUp, building, stats }: { caughtUp: boolean; building: boolean; stats: DeckStats | null }) {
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
    message = 'No live job posts matched this search. Try a broader role (for example "Sales Development Representative"), a wider location, or a longer posting window.';
  }

  return (
    <div className="mx-auto max-w-md rounded-card border-[1.5px] border-line bg-white px-6 py-10 text-center md:mt-6">
      <h2 className="font-display text-[24px] font-extrabold text-ink">{title}</h2>
      <p className="mt-2 text-[15px] text-body">{message}</p>
      {stats ? (
        <p className="mt-3 text-[12px] text-body">
          {stats.jobsFound} jobs found · {stats.decisionMakers} decision makers
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <PillLink href="/campaigns">Back to campaigns</PillLink>
        {noResults ? (
          <PillLink href="/campaigns/new" variant="secondary">
            New campaign
          </PillLink>
        ) : null}
      </div>
    </div>
  );
}

/** Loading state matching the deck card so swiping content doesn't jump in. */
function DeckSkeleton() {
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-3 w-28" />
          </div>
        </div>
        <Skeleton className="hidden h-6 w-48 md:block" />
      </div>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="md:mx-auto md:max-w-[680px] lg:mx-0 lg:max-w-none">
          <div className="rounded-card border-[1.5px] border-line bg-white p-5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-3 h-7 w-3/4" />
            <Skeleton className="mt-4 h-16 w-full rounded-[16px]" />
            <Skeleton className="mt-4 h-10 w-full rounded-pill" />
            <Skeleton className="mt-3 h-32 w-full rounded-[16px]" />
          </div>
          <div className="mt-6 flex justify-center gap-4">
            <Skeleton className="h-14 w-14 rounded-full" />
            <Skeleton className="h-14 w-40 rounded-pill" />
          </div>
        </div>
      </div>
    </div>
  );
}
