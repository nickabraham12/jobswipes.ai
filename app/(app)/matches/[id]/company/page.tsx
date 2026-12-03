"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, postJson } from "@/lib/client/api";
import { Spinner, PageLoader, PillButton } from "@/components/ui";
import { CompanyStats, WhyNowList, OrgChart, type DeckCard } from "@/components/CompanyPanel";

/** M9 · Company deep-dive (mobile route; the same data is a side panel on desktop decks). */
export default function CompanyDeepDivePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [m, setM] = useState<(DeckCard & { description?: string | null }) | null | false>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api<{ match: any }>(`/api/matches/${id}`)
      .then((d) => setM({ ...d.match, job_location: d.match.job_location ?? d.match.location ?? null }))
      .catch(() => setM(false));
  }, [id]);

  if (m === null) return <PageLoader label="Loading company" />;
  if (!m) return <p className="text-body">Not found.</p>;

  const first = m.contact_name.split(" ")[0];

  async function pass() {
    await postJson(`/api/matches/${id}/pass`).catch(() => {});
    router.push("/campaigns");
  }
  async function send() {
    setBusy(true);
    setErr(null);
    try {
      await postJson(`/api/matches/${id}/send`, { subject: m && m.draft_subject, body: m && m.draft_body });
      router.back();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[640px]">
      <header className="relative mb-4 flex min-h-[44px] items-center">
        <button type="button" onClick={() => router.back()} aria-label="Back" className="inline-flex h-11 w-11 items-center justify-center text-ink">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <span className="label-mono absolute left-1/2 -translate-x-1/2 !text-[12px] !tracking-[0.12em]">Data: ZoomInfo</span>
      </header>

      <div className="flex items-center gap-4">
        <span className="inline-flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-[20px] border-[1.5px] border-dashed border-blush-line bg-blush font-mono text-[11px] text-brand">
          logo
        </span>
        <div className="min-w-0">
          <h1 className="truncate font-display text-[28px] font-extrabold leading-tight text-ink">{m.company_name}</h1>
          <p className="truncate text-[15px] text-body">{[m.job_location, m.job_title].filter(Boolean).join(" · ")}</p>
        </div>
      </div>

      <div className="mt-5">
        <CompanyStats card={m} tone="white" />
      </div>

      <div className="label-mono mb-2 mt-6 !text-[12px] !tracking-[0.12em] !text-ink">Why this job</div>
      <div className="rounded-card border-[1.5px] border-line bg-white p-4">
        <WhyNowList card={m} size="md" />
      </div>

      <div className="label-mono mb-2 mt-6 !text-[12px] !tracking-[0.12em] !text-ink">Who you&apos;d report to</div>
      <div className="rounded-card border-[1.5px] border-line bg-white p-4">
        <OrgChart card={m} size="md" />
      </div>

      {m.description ? (
        <>
          <div className="label-mono mb-2 mt-6 !text-[12px] !tracking-[0.12em] !text-ink">About the role</div>
          <div className="rounded-card border-[1.5px] border-line bg-white p-4 text-[15px] leading-relaxed text-body">
            <p className="line-clamp-[12] whitespace-pre-line">{m.description}</p>
            {m.job_url ? (
              <a href={m.job_url} target="_blank" rel="noreferrer" className="mt-3 inline-block font-semibold underline">
                View full post
              </a>
            ) : null}
          </div>
        </>
      ) : null}

      {err ? <div className="mt-4 rounded-[16px] bg-butter px-4 py-3 text-sm text-butter-ink">{err}</div> : null}

      <div className="sticky bottom-0 -mx-5 mt-6 sm:-mx-6 flex gap-3 bg-paper-2 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 sm:px-6 md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
        <PillButton variant="secondary" size="lg" className="min-w-[132px]" onClick={pass}>
          Pass
        </PillButton>
        <PillButton size="lg" full onClick={send} disabled={busy}>
          {busy ? <Spinner /> : `Send to ${first}`}
        </PillButton>
      </div>
    </div>
  );
}
