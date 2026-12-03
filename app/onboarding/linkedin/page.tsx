"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, patchJson } from "@/lib/client/api";
import { OnboardingShell, InfoNote } from "@/components/OnboardingShell";
import { PillButton, Field, Spinner, TagPill } from "@/components/ui";

type Review = { fixes: { title: string; detail: string }[]; highlights: string[] };

/** M3 · Your LinkedIn profile. */
export default function OnboardingLinkedinPage() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  async function analyze() {
    setAnalyzing(true);
    try {
      const fd = new FormData();
      if (url) fd.append("linkedin_url", url);
      if (file) fd.append("file", file);
      const res = await api<{ review: Review }>("/api/profile/linkedin", { method: "POST", body: fd });
      setReview(res.review);
    } finally {
      setAnalyzing(false);
    }
  }

  async function skip() {
    await patchJson("/api/profile", { onboarding_step: "roles" });
    router.push("/onboarding/roles");
  }

  return (
    <OnboardingShell
      step="linkedin"
      title="Your LinkedIn profile"
      subtitle="We'll show you what to fix before hiring managers look you up, and pull out what's worth bragging about in your messages."
      onSkip={skip}
      footer={
        review ? (
          <PillButton full size="lg" onClick={() => router.push("/onboarding/roles")}>
            Continue
          </PillButton>
        ) : (
          <PillButton full size="lg" onClick={analyze} disabled={analyzing || (!url && !file)}>
            {analyzing ? <Spinner label="Reviewing" /> : "Review my profile"}
          </PillButton>
        )
      }
    >
      <div className="flex flex-col gap-5">
        <Field label="Profile URL" hint="Added to your signature so they can check you out.">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="linkedin.com/in/your-name" />
        </Field>

        <div>
          <div className="mb-1.5 text-sm font-semibold text-ink">Profile PDF</div>
          <div className="rounded-[18px] border-[1.5px] border-dashed border-blush-line px-5 py-4">
            <p className="text-[15px] text-body">
              On LinkedIn: <span className="font-semibold text-ink">Me › View profile › Resources › Save to PDF</span>, then upload it here.
            </p>
            <label className="mt-3 flex min-h-[48px] cursor-pointer items-center justify-center rounded-[14px] border-[1.5px] border-brand bg-white px-4 text-[15px] font-semibold text-ink">
              {fileName ?? "Upload profile PDF"}
              <input
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setFile(f);
                    setFileName(f.name);
                  }
                }}
              />
            </label>
          </div>
        </div>

        <InfoNote>We also match you in ZoomInfo to fill in work history and education you left off.</InfoNote>

        {review ? (
          <div className="rounded-card border-[1.5px] border-line bg-white p-5">
            <div className="label-mono mb-3">Profile review</div>
            {review.highlights.length ? (
              <ul className="flex flex-col gap-2">
                {review.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2 text-[14px] text-ink">
                    <TagPill tone="mint">Strong</TagPill>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {review.fixes.length ? (
              <ul className="mt-3 flex flex-col gap-2">
                {review.fixes.map((f) => (
                  <li key={f.title} className="flex items-start gap-2 text-[14px] text-ink">
                    <TagPill tone="butter">Fix</TagPill>
                    <span>
                      <span className="font-semibold">{f.title}:</span> {f.detail}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </OnboardingShell>
  );
}
