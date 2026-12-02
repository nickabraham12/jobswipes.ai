"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { api, patchJson } from "@/lib/client/api";
import { OnboardingShell } from "@/components/OnboardingShell";
import { PillButton, Field, Spinner, Card } from "@/components/ui";

type Review = { fixes: { title: string; detail: string }[]; highlights: string[] };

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
      title="Review your LinkedIn"
      subtitle="Paste your profile URL and upload your LinkedIn 'Save to PDF' export. We never fetch LinkedIn directly."
      footer={
        <div className="flex gap-3">
          <PillButton variant="ghost" onClick={skip}>
            Skip
          </PillButton>
          {review ? (
            <PillButton full onClick={() => router.push("/onboarding/roles")}>
              Continue
            </PillButton>
          ) : (
            <PillButton full onClick={analyze} disabled={analyzing || (!url && !file)}>
              {analyzing ? <Spinner label="Analyzing" /> : "Analyze profile"}
            </PillButton>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="LinkedIn URL">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="linkedin.com/in/you" />
        </Field>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-pill border-[1.5px] border-lav-line px-4 py-2 text-sm font-medium text-purple">
          {fileName ? (
            <>
              <Check size={16} /> {fileName}
            </>
          ) : (
            'Upload "Save to PDF"'
          )}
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

        {review ? (
          <Card>
            <div className="mb-3 flex items-center gap-2 text-purple">
              <Sparkles size={18} />
              <span className="font-semibold">AI review</span>
            </div>
            <div className="mb-3">
              <div className="label-mono mb-1">Highlights</div>
              <ul className="list-inside list-disc text-sm text-body">
                {review.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="label-mono mb-1">Fixes</div>
              {review.fixes.map((f) => (
                <p key={f.title} className="text-sm text-body">
                  <span className="font-semibold text-ink">{f.title}:</span> {f.detail}
                </p>
              ))}
            </div>
          </Card>
        ) : null}
      </div>
    </OnboardingShell>
  );
}
