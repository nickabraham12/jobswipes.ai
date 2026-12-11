"use client";

import { Avatar, StatTile, TagPill } from "@/components/ui";
import { safeExternalUrl } from "@/lib/safe-url";

/** One deck card as returned by /api/campaigns/[id]/deck and /api/matches/[id]. */
export type DeckCard = {
  id: string;
  contact_name: string;
  contact_title: string;
  contact_rule: string;
  contact_linkedin_url: string | null;
  email_status: string | null;
  angle: string;
  draft_subject: string;
  draft_body: string;
  signals: { line: string; type?: string }[] | null;
  job_title: string;
  job_location: string | null;
  company_name: string;
  company_website: string | null;
  job_url: string | null;
  posted_at: string | null;
  employees: number | null;
  revenue_range: string | null;
  last_funding: { round: string; date: string; amount?: string } | null;
  one_year_growth: number | null;
  news: { headline: string; date: string }[] | null;
  scoops: { type: string; date: string; line: string }[] | null;
  org_chart: { name: string; title: string }[] | null;
  attach_resume: boolean;
};

export const RULE_LABEL: Record<string, string> = {
  hiring_team: "On the hiring team",
  team_leader: "Leads the team you'd join",
  most_senior: "Most senior in the team",
};

export function postedAgo(iso: string | null) {
  if (!iso) return "recently";
  const days = Math.round((Date.now() - Date.parse(iso)) / 86400000);
  return days <= 0 ? "today" : days === 1 ? "1d ago" : `${days}d ago`;
}

function cap(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

type Why = { tag: string; tone: "brand" | "mint" | "blush" | "butter"; text: string; href?: string };

/** WHY NOW / WHY THIS JOB list: Job post, Funding, Scoop, News. */
export function whyNow(card: DeckCard): Why[] {
  const out: Why[] = [];
  out.push({
    tag: "Job post",
    tone: "brand",
    text: `${card.job_title} · posted ${postedAgo(card.posted_at)}${card.email_status === "valid" ? " · email verified" : ""}`,
    href: card.job_url ?? undefined,
  });
  if (card.last_funding?.round) {
    out.push({
      tag: "Funding",
      tone: "mint",
      text: `Raised ${card.last_funding.amount ? `a ${card.last_funding.amount} ` : ""}${card.last_funding.round}${card.last_funding.date ? ` · ${card.last_funding.date}` : ""}`,
    });
  }
  for (const s of (card.scoops ?? []).slice(0, 2)) out.push({ tag: "Scoop", tone: "blush", text: cap(s.line) });
  for (const n of (card.news ?? []).slice(0, 1)) out.push({ tag: "News", tone: "butter", text: n.headline });
  if (out.length === 1 && card.signals?.length) for (const s of card.signals.slice(0, 2)) out.push({ tag: "Signal", tone: "blush", text: cap(s.line) });
  return out;
}

/** 2×2 mono stat tiles (Employees, 1-yr growth, Revenue, Last round). */
export function CompanyStats({ card, tone = "paper" }: { card: DeckCard; tone?: "paper" | "white" }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <StatTile tone={tone} mono label="Employees" value={card.employees ? card.employees.toLocaleString() : "—"} />
      <StatTile
        tone={tone}
        mono
        label="1-yr growth"
        value={card.one_year_growth != null ? `${card.one_year_growth >= 0 ? "+" : ""}${Math.round(card.one_year_growth * 100)}%` : "—"}
        valueClassName={card.one_year_growth != null && card.one_year_growth > 0 ? "!text-mint-ink" : ""}
      />
      <StatTile tone={tone} mono label="Revenue" value={card.revenue_range ?? "—"} />
      <StatTile tone={tone} mono label="Last round" value={card.last_funding?.round ?? "—"} />
    </div>
  );
}

/** Tagged WHY NOW list. */
export function WhyNowList({ card, size = "sm" }: { card: DeckCard; size?: "sm" | "md" }) {
  const why = whyNow(card);
  if (!why.length) return null;
  const text = size === "md" ? "text-[15px]" : "text-[13px]";
  const tag = size === "md" ? "!px-3 !py-1 !text-[12px]" : "!px-2 !py-0.5 !text-[10px]";
  return (
    <ul className={size === "md" ? "divide-y divide-line" : "flex flex-col gap-2"}>
      {why.map((w, idx) => (
        <li key={idx} className={`flex items-start gap-3 ${text} text-ink ${size === "md" ? "py-3 first:pt-0 last:pb-0" : ""}`}>
          <TagPill tone={w.tone} className={`mt-0.5 ${tag}`}>
            {w.tag}
          </TagPill>
          <span className="min-w-0">
            {w.text}
            {safeExternalUrl(w.href) ? (
              <>
                {" · "}
                <a href={safeExternalUrl(w.href)} target="_blank" rel="noreferrer" className="underline">
                  View post
                </a>
              </>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Desktop COMPANY panel (D5). */
export function CompanyPanel({ card }: { card: DeckCard }) {
  return (
    <section className="rounded-card border-[1.5px] border-line bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="label-mono !text-ink">Company</span>
        <span className="label-mono">Data: ZoomInfo</span>
      </div>
      <CompanyStats card={card} />
      <div className="label-mono mb-2 mt-4 !text-ink">Why now</div>
      <WhyNowList card={card} />
    </section>
  );
}

/** WHO YOU'D REPORT TO: org chart with the contact highlighted and "You" at the bottom. */
export function OrgChart({ card, size = "sm" }: { card: DeckCard; size?: "sm" | "md" }) {
  const org = (card.org_chart ?? []).filter((p) => p && p.name);
  const contactIdx = org.findIndex((p) => p.name === card.contact_name);
  const above = contactIdx > 0 ? org[contactIdx - 1] : contactIdx === -1 && org[0] ? org[0] : null;
  return (
    <div className="flex flex-col items-stretch">
      {above ? (
        <>
          <OrgRow name={above.name} title={above.title} size={size} />
          <span className="mx-auto h-3 w-px bg-blush-line" />
        </>
      ) : null}
      <OrgRow name={card.contact_name} title={card.contact_title} highlight size={size} />
      <span className="mx-auto h-3 w-px border-l border-dashed border-blush-line" />
      <OrgRow name="You" title={`${card.job_title} (open)`} ghost size={size} />
    </div>
  );
}

export function OrgPanel({ card }: { card: DeckCard }) {
  return (
    <section className="rounded-card border-[1.5px] border-line bg-white p-4">
      <div className="label-mono mb-3 !text-ink">Who you&apos;d report to</div>
      <OrgChart card={card} />
    </section>
  );
}

function OrgRow({ name, title, highlight, ghost, size }: { name: string; title: string; highlight?: boolean; ghost?: boolean; size: "sm" | "md" }) {
  const md = size === "md";
  return (
    <div
      className={`flex items-center gap-3 rounded-[14px] border-[1.5px] ${md ? "px-4 py-3" : "px-3 py-2.5"} ${
        highlight ? "border-brand bg-blush" : ghost ? "border-dashed border-blush-line bg-white" : "border-line bg-white"
      }`}
    >
      <Avatar size={md ? 36 : 28} name={ghost ? undefined : name} solid={!ghost} className={ghost ? "!bg-white" : ""} />
      <div className="min-w-0 flex-1">
        <div className={`truncate font-semibold text-ink ${md ? "text-[15px]" : "text-[13px]"}`}>{name}</div>
        <div className={`truncate text-body ${md ? "text-[13px]" : "text-[11px]"}`}>{title}</div>
      </div>
      {highlight ? (
        md ? (
          <TagPill tone="brand">Your contact</TagPill>
        ) : (
          <span className="label-mono !text-[9px] !text-brand">Your contact</span>
        )
      ) : null}
    </div>
  );
}
