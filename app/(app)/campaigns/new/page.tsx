"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CampaignForm } from "@/components/CampaignForm";
import { api } from "@/lib/client/api";
import { PageLoader } from "@/components/ui";

function NewInner() {
  const params = useSearchParams();
  const queryRole = params.get("role") ?? "";
  const [role, setRole] = useState<string | null>(queryRole ? queryRole : null);

  useEffect(() => {
    if (queryRole) return;
    // Pre-fill the role with the seeker's top target role from their profile.
    api<{ profile: { default_roles?: string[] } | null }>("/api/profile")
      .then((d) => setRole(d.profile?.default_roles?.[0] ?? ""))
      .catch(() => setRole(""));
  }, [queryRole]);

  if (role === null) return <PageLoader label="Loading" />;
  return <CampaignForm initial={{ role }} />;
}

export default function NewCampaignPage() {
  return (
    <Suspense>
      <NewInner />
    </Suspense>
  );
}
