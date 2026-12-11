"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { OnboardingShell } from "@/components/OnboardingShell";
import { PillButton } from "@/components/ui";

/**
 * Stand-in for the provider (Google/Microsoft) consent screen in mock mode.
 * "Allow" navigates to the real Unipile callback with the fake account id.
 */
function ConsentInner() {
  const params = useSearchParams();
  const state = params.get("state") ?? "";
  const accountId = params.get("account_id") ?? "";
  const callback = `/api/email/callback?state=${encodeURIComponent(state)}&account_id=${encodeURIComponent(accountId)}&provider=GOOGLE&email=${encodeURIComponent("sam@example.com")}`;

  return (
    <OnboardingShell step="email" title="Allow access?" subtitle="This is a mock provider consent screen (USE_MOCKS=true).">
      <div className="rounded-card border-[1.5px] border-line bg-white p-5">
        <p className="mb-4 text-[15px] text-body">Job Swipe wants to read and send email on your behalf through your connected inbox.</p>
        <PillButton full size="lg" onClick={() => (window.location.href = callback)}>
          Allow
        </PillButton>
      </div>
    </OnboardingShell>
  );
}

export default function MockConsentPage() {
  return (
    <Suspense>
      <ConsentInner />
    </Suspense>
  );
}
