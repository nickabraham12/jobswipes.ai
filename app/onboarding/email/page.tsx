"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { api, postJson } from "@/lib/client/api";
import { OnboardingShell } from "@/components/OnboardingShell";
import { PillButton, Spinner } from "@/components/ui";

function EmailInner() {
  const params = useSearchParams();
  const error = params.get("error");
  const [connecting, setConnecting] = useState<string | null>(null);
  const [resumeName, setResumeName] = useState<string | null>(null);

  async function connect(provider: "GOOGLE" | "OUTLOOK") {
    setConnecting(provider);
    try {
      const { url } = await postJson<{ url: string }>("/api/email/connect", { provider });
      window.location.href = url;
    } catch {
      setConnecting(null);
    }
  }

  async function uploadResume(file: File) {
    const fd = new FormData();
    fd.append("file", file);
    await api("/api/profile/resume", { method: "POST", body: fd });
    setResumeName(file.name);
  }

  return (
    <OnboardingShell
      step="email"
      title="Connect your email"
      subtitle="You'll send from your own inbox. We use Unipile's secure hosted sign-in. We never store your password."
    >
      {error ? (
        <p className="mb-4 rounded-card border border-butter bg-butter px-4 py-3 text-sm text-butter-ink">
          {error === "expired" ? "That link expired. Try again." : "Couldn't connect. Try again."}
        </p>
      ) : null}

      <div className="flex flex-col gap-3">
        <PillButton variant="secondary" full onClick={() => connect("GOOGLE")} disabled={!!connecting}>
          {connecting === "GOOGLE" ? <Spinner /> : "Continue with Gmail"}
        </PillButton>
        <PillButton variant="secondary" full onClick={() => connect("OUTLOOK")} disabled={!!connecting}>
          {connecting === "OUTLOOK" ? <Spinner /> : "Continue with Outlook"}
        </PillButton>
      </div>

      <div className="mt-8 rounded-card border border-line bg-white p-4">
        <div className="mb-1 font-semibold text-ink">Resume (optional)</div>
        <p className="mb-3 text-sm text-body">PDF or DOCX, 5MB max. We can attach it to your emails.</p>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-pill border-[1.5px] border-lav-line px-4 py-2 text-sm font-medium text-purple">
          {resumeName ? (
            <>
              <Check size={16} /> {resumeName}
            </>
          ) : (
            "Upload resume"
          )}
          <input
            type="file"
            accept=".pdf,.docx"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && uploadResume(e.target.files[0])}
          />
        </label>
      </div>
    </OnboardingShell>
  );
}

export default function OnboardingEmailPage() {
  return (
    <Suspense>
      <EmailInner />
    </Suspense>
  );
}
