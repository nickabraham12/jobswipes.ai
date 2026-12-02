"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { api, patchJson } from "@/lib/client/api";
import { OnboardingShell } from "@/components/OnboardingShell";
import { PillButton, Chip } from "@/components/ui";

const SUGGESTIONS = ["Head of Growth", "VP Marketing", "Growth Lead", "Head of Demand Gen", "Director of Marketing"];

export default function OnboardingRolesPage() {
  const router = useRouter();
  const [roles, setRoles] = useState<string[]>([]);
  const [custom, setCustom] = useState("");

  useEffect(() => {
    api<{ profile: { default_roles?: string[] } }>("/api/profile")
      .then((d) => d.profile?.default_roles?.length && setRoles(d.profile.default_roles))
      .catch(() => {});
  }, []);

  function toggle(role: string) {
    setRoles((r) => (r.includes(role) ? r.filter((x) => x !== role) : r.length < 3 ? [...r, role] : r));
  }

  async function next() {
    await patchJson("/api/profile", { default_roles: roles, onboarding_step: "wins" });
    router.push("/onboarding/wins");
  }

  const full = roles.length >= 3;

  return (
    <OnboardingShell
      step="roles"
      title="What roles are you after?"
      subtitle="Pick up to 3. These seed your campaigns."
      footer={
        <PillButton full onClick={next} disabled={roles.length === 0}>
          Continue
        </PillButton>
      }
    >
      <div className="flex flex-wrap gap-2">
        {[...new Set([...SUGGESTIONS, ...roles])].map((r) => (
          <Chip key={r} selected={roles.includes(r)} onClick={() => toggle(r)}>
            {r}
          </Chip>
        ))}
      </div>
      {full ? <p className="mt-3 text-sm text-body">Max of 3 roles reached.</p> : null}

      <form
        className="mt-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (custom && !full) {
            setRoles((r) => [...r, custom]);
            setCustom("");
          }
        }}
      >
        <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Add a role" disabled={full} />
        <PillButton type="submit" variant="secondary" disabled={full || !custom}>
          <Plus size={18} />
        </PillButton>
      </form>
    </OnboardingShell>
  );
}
