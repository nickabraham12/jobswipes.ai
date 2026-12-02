"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson, patchJson } from "@/lib/client/api";
import { PillButton, Chip, Field, Card, Spinner, MonoLabel } from "@/components/ui";

const WINDOWS: { id: "24h" | "7d" | "30d"; label: string }[] = [
  { id: "24h", label: "Past 24h" },
  { id: "7d", label: "Past 7 days" },
  { id: "30d", label: "Past 30 days" },
];
const SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"];

export type CampaignValues = {
  role: string;
  location: string;
  industry: string;
  posted_window: "24h" | "7d" | "30d";
  company_sizes: string[];
  require_recent_funding: boolean;
  require_headcount_growth: boolean;
};

export function CampaignForm({
  initial,
  campaignId,
}: {
  initial: Partial<CampaignValues>;
  campaignId?: string;
}) {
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
      company_sizes: p.company_sizes.includes(s)
        ? p.company_sizes.filter((x) => x !== s)
        : [...p.company_sizes, s],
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

  return (
    <div className="max-w-xl">
      <h1 className="mb-6 text-2xl">{campaignId ? "Edit campaign" : "New campaign"}</h1>
      <div className="flex flex-col gap-5">
        <Field label="Role">
          <input value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })} placeholder="Head of Growth" />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Location">
            <input value={v.location} onChange={(e) => setV({ ...v, location: e.target.value })} placeholder="United States" />
          </Field>
          <Field label="Industry">
            <input value={v.industry} onChange={(e) => setV({ ...v, industry: e.target.value })} placeholder="Software" />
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
              <Chip key={s} selected={v.company_sizes.includes(s)} onClick={() => toggleSize(s)}>
                {s}
              </Chip>
            ))}
          </div>
        </div>

        <Card>
          <Toggle
            label="Recent funding only"
            hint="Only companies with a funding round in the last 12 months."
            value={v.require_recent_funding}
            onChange={(b) => setV({ ...v, require_recent_funding: b })}
          />
          <div className="my-3 h-px bg-line" />
          <Toggle
            label="Headcount growth only"
            hint="Only companies that grew headcount over the last year."
            value={v.require_headcount_growth}
            onChange={(b) => setV({ ...v, require_headcount_growth: b })}
          />
        </Card>

        <MonoLabel>Refresh cadence: every 7 days (fixed)</MonoLabel>

        <PillButton full onClick={submit} disabled={busy || !v.role}>
          {busy ? <Spinner label={campaignId ? "Saving" : "Creating & finding jobs"} /> : campaignId ? "Save changes" : "Create campaign"}
        </PillButton>
      </div>
    </div>
  );
}

function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: boolean;
  onChange: (b: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block font-semibold text-ink">{label}</span>
        <span className="block text-sm text-body">{hint}</span>
      </span>
      <button
        type="button"
        onClick={() => onChange(!value)}
        className={`relative h-7 w-12 shrink-0 rounded-pill transition ${value ? "bg-purple" : "bg-line"}`}
        aria-pressed={value}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${value ? "left-6" : "left-1"}`} />
      </button>
    </label>
  );
}
