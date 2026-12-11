"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, patchJson, postJson } from "@/lib/client/api";
import { OnboardingShell } from "@/components/OnboardingShell";
import { PillButton, Spinner } from "@/components/ui";

/** M2 · Connect your email. */
function EmailInner() {
  const params = useSearchParams();
  const router = useRouter();
  const error = params.get("error");
  const [connecting, setConnecting] = useState<string | null>(null);
  const [connected, setConnected] = useState<{ provider: string; email: string } | null>(null);
  const [resumeName, setResumeName] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  useEffect(() => {
    api<{ emailAccount: { provider: string; email: string; status: string } | null; profile: { resume_path?: string | null } }>("/api/me")
      .then((d) => {
        if (d.emailAccount && d.emailAccount.status === "running") setConnected({ provider: d.emailAccount.provider, email: d.emailAccount.email });
        if (d.profile?.resume_path) setResumeName(d.profile.resume_path.split("/").pop() ?? "Resume");
      })
      .catch(() => {});
  }, []);

  async function connect(provider: "GOOGLE" | "OUTLOOK") {
    setConnectError(null);
    setConnecting(provider);
    try {
      const { url } = await postJson<{ url: string }>("/api/email/connect", { provider });
      window.location.href = url;
    } catch (e) {
      // Surface the failure instead of silently doing nothing. The most common
      // cause is an inactive email provider (Unipile) subscription, which the
      // API reports as a 403.
      const msg = (e as Error).message ?? "";
      setConnectError(
        /inactive_subscription|403/i.test(msg)
          ? "Email connection is temporarily unavailable. Please try again later."
          : "Couldn't start the email connection. Please try again.",
      );
      setConnecting(null);
    }
  }

  async function uploadResume(file: File) {
    const fd = new FormData();
    fd.append("file", file);
    await api("/api/profile/resume", { method: "POST", body: fd });
    setResumeName(file.name);
  }

  async function next() {
    await patchJson("/api/profile", { onboarding_step: "linkedin" }).catch(() => {});
    router.push("/onboarding/linkedin");
  }

  return (
    <OnboardingShell
      step="email"
      title="Connect your email"
      subtitle="Every message goes out from your own inbox, so hiring managers reply straight to you."
      footer={
        <PillButton full size="lg" onClick={next} disabled={!connected}>
          Continue
        </PillButton>
      }
    >
      {error || connectError ? (
        <p className="mb-4 rounded-[16px] bg-butter px-4 py-3 text-sm text-butter-ink">
          {connectError ?? (error === "expired" ? "That link expired. Try again." : "Couldn't connect. Try again.")}
        </p>
      ) : null}

      <div className="flex flex-col gap-3">
        <ProviderRow
          title={connected?.provider === "GOOGLE" ? `Gmail · ${connected.email}` : "Continue with Gmail"}
          sub={connected?.provider === "GOOGLE" ? "Connected" : "Send + read replies"}
          busy={connecting === "GOOGLE"}
          done={connected?.provider === "GOOGLE"}
          onClick={() => connect("GOOGLE")}
          disabled={!!connecting}
        />
        <ProviderRow
          title={connected?.provider === "OUTLOOK" ? `Outlook · ${connected.email}` : "Continue with Outlook"}
          sub={connected?.provider === "OUTLOOK" ? "Connected" : "Microsoft 365 or Outlook.com"}
          busy={connecting === "OUTLOOK"}
          done={connected?.provider === "OUTLOOK"}
          onClick={() => connect("OUTLOOK")}
          disabled={!!connecting}
        />
      </div>

      <div className="mt-7 text-sm font-semibold text-ink">Your resume (optional)</div>
      <div className="mt-2 flex items-center gap-3 rounded-[18px] border-[1.5px] border-dashed border-blush-line px-4 py-4">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ink">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5" />
        </svg>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-ink">{resumeName ?? "Upload PDF or DOCX"}</div>
          <div className="text-[13px] text-body">Attached to your emails</div>
        </div>
        <label className="inline-flex min-h-[44px] cursor-pointer items-center rounded-pill border-[1.5px] border-brand bg-white px-5 text-[15px] font-semibold text-ink">
          {resumeName ? "Replace" : "Upload"}
          <input type="file" accept=".pdf,.docx" className="hidden" onChange={(e) => e.target.files?.[0] && uploadResume(e.target.files[0])} />
        </label>
      </div>

      <p className="mt-5 text-[13px] leading-relaxed text-body">
        Nothing sends without your swipe, and we cap it at 25 emails a day to protect your inbox. Disconnect anytime in Settings.
      </p>
    </OnboardingShell>
  );
}

function ProviderRow({
  title,
  sub,
  onClick,
  busy,
  done,
  disabled,
}: {
  title: string;
  sub: string;
  onClick: () => void;
  busy?: boolean;
  done?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-[84px] w-full items-center gap-4 rounded-[20px] border-[1.5px] bg-white px-4 py-3 text-left transition hover:border-brand disabled:opacity-60 ${
        done ? "border-brand" : "border-blush-line"
      }`}
    >
      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border-[1.5px] border-dashed border-blush-line bg-blush text-brand">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-semibold text-ink">{title}</span>
        <span className="block text-[14px] text-body">{sub}</span>
      </span>
      {busy ? (
        <Spinner />
      ) : done ? (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-mint text-mint-ink">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </span>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-ink">
          <path d="m9 18 6-6-6-6" />
        </svg>
      )}
    </button>
  );
}

export default function OnboardingEmailPage() {
  return (
    <Suspense>
      <EmailInner />
    </Suspense>
  );
}
