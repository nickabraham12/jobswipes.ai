"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, patchJson } from "@/lib/client/api";
import { OnboardingShell } from "@/components/OnboardingShell";
import { PillButton, TagPill } from "@/components/ui";

const PLACEHOLDERS = ["What you did, the number, and where", "Another win (optional)", "One more (optional)"];

/** M5 · What are you proudest of? */
export default function OnboardingWinsPage() {
  const router = useRouter();
  const [wins, setWins] = useState<string[]>(["", "", ""]);
  const [firstRole, setFirstRole] = useState<string | null>(null);
  const [fromProfile, setFromProfile] = useState(false);

  useEffect(() => {
    api<{ profile: { wins?: string[]; default_roles?: string[]; profile_review?: { highlights?: string[] } } }>("/api/profile")
      .then((d) => {
        const saved = d.profile?.wins ?? [];
        // Pre-fill the three wins from the achievements we generated off the
        // LinkedIn profile review, unless the user already saved their own.
        const highlights = d.profile?.profile_review?.highlights ?? [];
        if (saved.length) {
          setWins([0, 1, 2].map((i) => saved[i] ?? ""));
        } else if (highlights.length) {
          setWins([0, 1, 2].map((i) => highlights[i] ?? ""));
          setFromProfile(true);
        }
        setFirstRole(d.profile?.default_roles?.[0] ?? null);
      })
      .catch(() => {});
  }, []);

  const filled = wins.map((w) => w.trim()).filter(Boolean);

  async function finish() {
    await patchJson("/api/profile", { wins: filled, onboarding_step: "done" });
    const q = firstRole ? `?role=${encodeURIComponent(firstRole)}` : "";
    router.push(`/campaigns/new${q}`);
    router.refresh();
  }

  return (
    <OnboardingShell
      step="wins"
      title="What are you proudest of?"
      subtitle={
        fromProfile
          ? "We drafted these from your LinkedIn profile. Edit the numbers so they're exactly right."
          : "Two or three wins with numbers. We'll pick the best fit for each email."
      }
      footer={
        <PillButton full size="lg" onClick={finish} disabled={filled.length === 0}>
          Find my first jobs
        </PillButton>
      }
    >
      <div className="flex flex-col gap-3">
        {PLACEHOLDERS.map((ph, i) => (
          <div key={i} className="flex items-start gap-3">
            <span className="mt-3 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blush font-mono text-[13px] font-medium text-brand">
              {i + 1}
            </span>
            <textarea
              rows={2}
              value={wins[i]}
              onChange={(e) => setWins((ws) => ws.map((w, j) => (j === i ? e.target.value : w)))}
              placeholder={ph}
              className="!min-h-[80px]"
            />
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-[18px] border-[1.5px] border-line bg-white p-4">
        <div className="flex items-start gap-3">
          <TagPill tone="mint">Strong</TagPill>
          <span className="text-[15px] text-ink">&ldquo;Grew pipeline from 2M to 6M in 9 months at Acme&rdquo;</span>
        </div>
        <div className="mt-3 flex items-start gap-3">
          <TagPill tone="butter">Weak</TagPill>
          <span className="text-[15px] text-ink">&ldquo;Responsible for pipeline&rdquo;</span>
        </div>
      </div>
    </OnboardingShell>
  );
}
