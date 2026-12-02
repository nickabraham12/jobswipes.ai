"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { api, patchJson } from "@/lib/client/api";
import { OnboardingShell } from "@/components/OnboardingShell";
import { PillButton } from "@/components/ui";

export default function OnboardingWinsPage() {
  const router = useRouter();
  const [wins, setWins] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [firstRole, setFirstRole] = useState<string | null>(null);

  useEffect(() => {
    api<{ profile: { wins?: string[]; default_roles?: string[] } }>("/api/profile")
      .then((d) => {
        if (d.profile?.wins?.length) setWins(d.profile.wins);
        setFirstRole(d.profile?.default_roles?.[0] ?? null);
      })
      .catch(() => {});
  }, []);

  async function finish() {
    await patchJson("/api/profile", { wins, onboarding_step: "done" });
    const q = firstRole ? `?role=${encodeURIComponent(firstRole)}` : "";
    router.push(`/campaigns/new${q}`);
    router.refresh();
  }

  const full = wins.length >= 3;

  return (
    <OnboardingShell
      step="wins"
      title="Your best wins"
      subtitle="Add up to 3 concrete results with numbers. These go straight into your emails."
      footer={
        <PillButton full onClick={finish} disabled={wins.length === 0}>
          Find my first jobs
        </PillButton>
      }
    >
      <div className="flex flex-col gap-2">
        {wins.map((w, i) => (
          <div key={i} className="flex items-center gap-2 rounded-card border border-line bg-white px-4 py-3">
            <span className="flex-1 text-sm text-ink">{w}</span>
            <button onClick={() => setWins((ws) => ws.filter((_, j) => j !== i))} aria-label="Remove win" className="text-body">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>

      {!full ? (
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft) {
              setWins((w) => [...w, draft]);
              setDraft("");
            }
          }}
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="grew pipeline 3x in 9 months at Acme" />
          <PillButton type="submit" variant="secondary" disabled={!draft}>
            <Plus size={18} />
          </PillButton>
        </form>
      ) : (
        <p className="mt-3 text-sm text-body">Max of 3 wins reached.</p>
      )}
    </OnboardingShell>
  );
}
