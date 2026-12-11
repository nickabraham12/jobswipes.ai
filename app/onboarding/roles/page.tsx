"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, patchJson } from "@/lib/client/api";
import { OnboardingShell } from "@/components/OnboardingShell";
import { PillButton, Chip } from "@/components/ui";

const SUGGESTIONS = ["Director of Demand Gen", "Growth Lead", "Marketing Director", "Head of Marketing", "Head of Growth", "VP Marketing"];

/** M4 · What roles do you want? */
export default function OnboardingRolesPage() {
  const router = useRouter();
  const [roles, setRoles] = useState<string[]>([]);
  const [custom, setCustom] = useState("");

  useEffect(() => {
    api<{ profile: { default_roles?: string[] } }>("/api/profile")
      .then((d) => d.profile?.default_roles?.length && setRoles(d.profile.default_roles))
      .catch(() => {});
  }, []);

  const MAX_ROLES = 6;
  const full = roles.length >= MAX_ROLES;

  function add(role: string) {
    const r = role.trim();
    if (!r || full || roles.some((x) => x.toLowerCase() === r.toLowerCase())) return;
    setRoles((rs) => [...rs, r]);
  }
  function remove(role: string) {
    setRoles((rs) => rs.filter((x) => x !== role));
  }

  async function next() {
    await patchJson("/api/profile", { default_roles: roles, onboarding_step: "wins" });
    router.push("/onboarding/wins");
  }

  const suggestions = SUGGESTIONS.filter((s) => !roles.some((r) => r.toLowerCase() === s.toLowerCase()));

  return (
    <OnboardingShell
      step="roles"
      title="What roles do you want?"
      subtitle="Your default for new campaigns. You can change it per campaign."
      footer={
        <PillButton full size="lg" onClick={next} disabled={roles.length === 0}>
          Next
        </PillButton>
      }
    >
      {roles.length ? (
        <div className="mb-5 flex flex-wrap gap-2">
          {roles.map((r) => (
            <Chip key={r} selected onClick={() => remove(r)}>
              {r}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="ml-1">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </Chip>
          ))}
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          add(custom);
          setCustom("");
        }}
      >
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">Add a title</span>
          <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. Director of Marketing" disabled={full} />
        </label>
      </form>
      {full ? <p className="mt-2 text-[13px] text-body">Up to {MAX_ROLES} roles. Remove one to add another.</p> : null}

      {suggestions.length ? (
        <>
          <div className="label-mono mb-3 mt-6">Suggested from your profile</div>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <Chip key={s} onClick={() => add(s)}>
                + {s}
              </Chip>
            ))}
          </div>
        </>
      ) : null}
    </OnboardingShell>
  );
}
