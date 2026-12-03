"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, postJson, patchJson } from "@/lib/client/api";
import { PillButton, Spinner, PageLoader, Segmented, Avatar, Checkbox } from "@/components/ui";

/** M10 · Review message. */
export default function MatchEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [match, setMatch] = useState<any>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachResume, setAttachResume] = useState(false);
  const [resumeName, setResumeName] = useState<string | null>(null);
  const [channel, setChannel] = useState<"email" | "linkedin">("email");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<{ match: any }>(`/api/matches/${id}`), api<{ profile: any }>("/api/settings")]).then(([m, p]) => {
      setMatch(m.match);
      setSubject(m.match.draft_subject ?? "");
      setBody(m.match.draft_body ?? "");
      setAttachResume(p.profile?.attach_resume ?? false);
      setResumeName(p.profile?.resume_path ? p.profile.resume_path.split("/").pop() : null);
    });
  }, [id]);

  if (!match) return <PageLoader label="Loading draft" />;

  async function rewrite() {
    setBusy("rewrite");
    setErr(null);
    try {
      const r = await postJson<{ subject: string; body: string }>(`/api/matches/${id}/rewrite`);
      setSubject(r.subject);
      setBody(r.body);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleResume(next: boolean) {
    setAttachResume(next);
    await patchJson("/api/settings", { attach_resume: next });
  }

  async function save() {
    await patchJson(`/api/matches/${id}`, { draft_subject: subject, draft_body: body });
  }

  async function approveAndSend() {
    setBusy("send");
    setErr(null);
    try {
      await save();
      await postJson(`/api/matches/${id}/send`, { subject, body });
      router.back();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  }

  async function pass() {
    await postJson(`/api/matches/${id}/pass`).catch(() => {});
    router.back();
  }

  return (
    <div className="mx-auto max-w-[640px]">
      <header className="relative mb-4 flex min-h-[44px] items-center">
        <button type="button" onClick={() => router.back()} aria-label="Close" className="inline-flex h-11 w-11 items-center justify-center text-ink">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 font-display text-[18px] font-extrabold text-ink">Review message</h1>
      </header>

      {/* Contact card */}
      <div className="flex items-center gap-3 rounded-[20px] border-[1.5px] border-line bg-white px-4 py-3">
        <Avatar size={48} name={match?.contact_name} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] font-semibold text-ink">{match.contact_name}</div>
          <div className="truncate text-[14px] text-body">
            {match.contact_title} · {match.company_name}
          </div>
        </div>
        <PillButton variant="secondary" size="sm" onClick={() => router.push(`/matches/${id}/company`)}>
          Swap
        </PillButton>
      </div>

      <div className="mt-4">
        <Segmented
          value={channel}
          onChange={setChannel}
          options={[
            { id: "email", label: "Email" },
            { id: "linkedin", label: "LinkedIn", disabled: !match.contact_linkedin_url },
          ]}
        />
      </div>

      {err ? <div className="mt-4 rounded-[16px] bg-butter px-4 py-3 text-sm text-butter-ink">{err}</div> : null}

      {channel === "linkedin" ? (
        <div className="mt-5 rounded-[20px] border-[1.5px] border-line bg-white p-5 text-[15px] text-body">
          LinkedIn sends are coming soon. For now, open{" "}
          <a href={match.contact_linkedin_url} target="_blank" rel="noreferrer" className="underline">
            {match.contact_name}&apos;s profile
          </a>{" "}
          and send the message from there.
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-ink">Subject</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} onBlur={save} />
          </label>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-sm font-semibold text-ink">Message</span>
              <button
                type="button"
                onClick={rewrite}
                disabled={busy === "rewrite"}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-pill bg-blush px-4 text-[13px] font-semibold text-brand disabled:opacity-50"
              >
                {busy === "rewrite" ? <Spinner /> : "Rewrite"}
              </button>
            </div>
            <textarea rows={11} value={body} onChange={(e) => setBody(e.target.value)} onBlur={save} className="!min-h-[280px] !px-4 !py-4 text-[16px] leading-relaxed" />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-semibold text-ink">Attachment</span>
            <div className="flex items-center gap-3 rounded-[20px] border-[1.5px] border-line bg-white px-4 py-3">
              <span className="inline-flex h-11 w-9 shrink-0 rounded-[8px] bg-blush" aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold text-ink">{resumeName ?? "Resume.pdf"}</div>
                <div className="text-[13px] text-body">{resumeName ? "Your uploaded resume" : "Upload one in Settings"}</div>
              </div>
              <Checkbox checked={attachResume} onChange={toggleResume} label="" className="!min-h-0" />
            </div>
          </div>
        </div>
      )}

      {/* Pinned actions */}
      <div className="sticky bottom-0 -mx-5 mt-6 sm:-mx-6 flex gap-3 bg-paper-2 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 sm:px-6 md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
        <PillButton variant="secondary" size="lg" className="min-w-[132px]" onClick={pass}>
          Pass
        </PillButton>
        <PillButton size="lg" full onClick={approveAndSend} disabled={busy === "send" || channel !== "email"}>
          {busy === "send" ? <Spinner /> : "Approve & send"}
        </PillButton>
      </div>
    </div>
  );
}
