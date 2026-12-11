"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson, patchJson } from "@/lib/client/api";
import { PillButton, Chip, Field, Spinner, CheckRow } from "@/components/ui";

const WINDOWS: { id: "24h" | "7d" | "30d"; label: string }[] = [
  { id: "24h", label: "Last 24 hours" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
];
const SIZES = ["11-50", "51-200", "201-1000", "1000+"];
const SIZE_LABEL: Record<string, string> = { "11-50": "11–50", "51-200": "51–200", "201-1000": "201–1,000", "1000+": "1,000+" };
const LOCATIONS = [
  "Remote · US",
  "Remote · Global",
  "United States",
  "San Francisco Bay Area",
  "New York",
  "Austin",
  "Boston",
  "Seattle",
  "Remote · Europe",
  "United Kingdom",
  "Canada",
];
const INDUSTRIES = [
  "SaaS",
  "Fintech",
  "Healthcare / HealthTech",
  "E-commerce / Retail",
  "AI / ML",
  "Cybersecurity",
  "Marketing / AdTech",
  "Logistics / Supply Chain",
  "Education / EdTech",
  "Real Estate / PropTech",
  "Media / Entertainment",
  "Energy / CleanTech",
];

/** Keep an already-saved value selectable even if it is not in the preset list. */
function withCurrent(options: string[], current: string): string[] {
  return current && !options.includes(current) ? [current, ...options] : options;
}

export type CampaignValues = {
  role: string;
  location: string;
  industry: string;
  posted_window: "24h" | "7d" | "30d";
  company_sizes: string[];
  require_recent_funding: boolean;
  require_headcount_growth: boolean;
};

/**
 * M6 / D4 · New campaign.
 * Mobile: X + "New campaign" mono header, heading, pill inputs, chips, "Only
 * companies that… (optional)" check box card, "Create campaign" pinned bottom.
 * Desktop: white card form (max 640px) with the CTA bottom-right, and a right
 * column: "Look for new jobs: Every 7 days 🔒" + "HOW IT WORKS" 1–3.
 */
export function CampaignForm({ initial, campaignId }: { initial: Partial<CampaignValues>; campaignId?: string }) {
  const router = useRouter();
  const [v, setV] = useState<CampaignValues>({
    role: initial.role ?? "",
    location: initial.location ?? "",
    industry: initial.industry ?? "",
    posted_window: initial.posted_window ?? "7d",
    company_sizes: initial.company_sizes ?? [],
    require_recent_funding: initial.require_recent_funding ?? false,
    require_headcount_growth: initial.require_headcount_growth ?? false,
  });
  const [busy, setBusy] = useState(false);

  function toggleSize(s: string) {
    setV((p) => ({
      ...p,
      company_sizes: p.company_sizes.includes(s) ? p.company_sizes.filter((x) => x !== s) : [...p.company_sizes, s],
    }));
  }

  async function submit() {
    setBusy(true);
    try {
      if (campaignId) {
        await patchJson(`/api/campaigns/${campaignId}`, v);
        router.push("/campaigns");
      } else {
        const { id } = await postJson<{ id: string }>("/api/campaigns", v);
        router.push(`/campaigns/${id}/deck`);
      }
      router.refresh();
    } catch {
      setBusy(false);
    }
  }

  const cta = busy ? <Spinner label={campaignId ? "Saving" : "Creating"} /> : campaignId ? "Save changes" : "Create campaign";

  return (
    <div className="-mt-1">
      {/* Header */}
      <header className="relative mb-5 flex min-h-[44px] items-center md:mb-6 md:gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Close"
          className="inline-flex h-11 w-11 items-center justify-center text-ink md:h-8 md:w-8 md:rounded-full md:border-[1.5px] md:border-line md:bg-white"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="md:hidden">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="hidden md:block">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <span className="absolute left-1/2 -translate-x-1/2 font-mono text-[14px] text-body md:hidden">{campaignId ? "Edit campaign" : "New campaign"}</span>
        <h1 className="hidden font-display text-[26px] font-extrabold text-ink md:block">{campaignId ? "Edit campaign" : "New campaign"}</h1>
      </header>

      <div className="md:mx-auto md:max-w-[640px] lg:mx-0 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,640px)_minmax(220px,300px)] lg:items-start lg:gap-5">
        {/* Form */}
        <div className="md:rounded-card md:border-[1.5px] md:border-line md:bg-white md:p-6">
          <h2 className="font-display text-[30px] font-extrabold leading-[1.1] text-ink md:hidden">What job are you going after?</h2>
          <p className="mt-2 text-[15px] text-body md:hidden">One campaign per role. Pre-filled from your profile.</p>

          <div className="mt-5 flex flex-col gap-5 md:mt-0 md:gap-4">
            <Field label="Role">
              <input value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })} placeholder="Head of Growth" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Location">
                <select value={v.location} onChange={(e) => setV({ ...v, location: e.target.value })}>
                  <option value="">Any location</option>
                  {withCurrent(LOCATIONS, v.location).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Industry">
                <select value={v.industry} onChange={(e) => setV({ ...v, industry: e.target.value })}>
                  <option value="">Any industry</option>
                  {withCurrent(INDUSTRIES, v.industry).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div>
              <span className="mb-2 block text-sm font-semibold text-ink">Job posted</span>
              <div className="flex flex-wrap gap-2">
                {WINDOWS.map((w) => (
                  <Chip key={w.id} selected={v.posted_window === w.id} onClick={() => setV({ ...v, posted_window: w.id })}>
                    {w.label}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-sm font-semibold text-ink">Company size</span>
              <div className="flex flex-wrap gap-2">
                {SIZES.map((s) => (
                  <Chip key={s} selected={v.company_sizes.includes(s)} onClick={() => toggleSize(s)} className="!px-3.5">
                    {SIZE_LABEL[s] ?? s}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-sm font-semibold text-ink">
                Only companies that… <span className="font-normal text-body">(optional)</span>
              </span>
              <div className="divide-y divide-line rounded-[18px] border-[1.5px] border-blush-line bg-white">
                <CheckRow checked={v.require_recent_funding} onChange={(b) => setV({ ...v, require_recent_funding: b })}>
                  Raised funding in the last 12 months
                </CheckRow>
                <CheckRow checked={v.require_headcount_growth} onChange={(b) => setV({ ...v, require_headcount_growth: b })}>
                  Grew headcount 20%+ this year
                </CheckRow>
              </div>
            </div>
          </div>

          <div className="mt-5 hidden justify-end md:flex">
            <PillButton onClick={submit} disabled={busy || !v.role}>
              {cta}
            </PillButton>
          </div>
        </div>

        {/* Right column (desktop) */}
        <aside className="hidden lg:block">
          <div className="mb-1.5 text-sm font-semibold text-ink">Look for new jobs</div>
          <div className="flex min-h-[44px] items-center justify-between rounded-[14px] bg-blush px-4 text-[14px] font-medium text-brand">
            Every 7 days
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          </div>
          <div className="mt-4 rounded-card border-[1.5px] border-line bg-white p-4">
            <div className="label-mono mb-3">How it works</div>
            <ol className="flex flex-col gap-3">
              {["We pull live job posts for this role", "We find the person you'd report to", "We verify their email. No verified email, no card."].map((t, i) => (
                <li key={t} className="flex items-start gap-3 text-[13px] text-ink">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand font-mono text-[10px] text-white">{i + 1}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>

      {/* Mobile pinned CTA */}
      <div className="sticky bottom-0 -mx-5 mt-6 sm:-mx-6 bg-paper-2 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 sm:px-6 md:hidden">
        <PillButton full size="lg" onClick={submit} disabled={busy || !v.role}>
          {cta}
        </PillButton>
      </div>
    </div>
  );
}
