"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, X, Send } from "lucide-react";
import { api, postJson, patchJson } from "@/lib/client/api";
import { PillButton, Field, Card, Spinner } from "@/components/ui";

export default function MatchEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [match, setMatch] = useState<any>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachResume, setAttachResume] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<{ match: any }>(`/api/matches/${id}`), api<{ profile: any }>("/api/settings")]).then(
      ([m, p]) => {
        setMatch(m.match);
        setSubject(m.match.draft_subject ?? "");
        setBody(m.match.draft_body ?? "");
        setAttachResume(p.profile?.attach_resume ?? false);
      },
    );
  }, [id]);

  if (!match) return <Spinner label="Loading draft" />;

  async function rewrite() {
    setBusy("rewrite");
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

  async function toggleResume() {
    const next = !attachResume;
    setAttachResume(next);
    await patchJson("/api/settings", { attach_resume: next });
  }

  async function save() {
    await patchJson(`/api/matches/${id}`, { draft_subject: subject, draft_body: body });
  }

  async function approveAndSend() {
    setBusy("send");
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
    <div className="max-w-2xl">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl">Review and edit</h1>
        <PillButton variant="secondary" onClick={rewrite} disabled={busy === "rewrite"}>
          {busy === "rewrite" ? <Spinner /> : <><Sparkles size={16} /> AI rewrite</>}
        </PillButton>
      </header>

      <p className="mb-4 text-sm text-body">
        To {match.contact_name} · {match.contact_title} at {match.company_name}
      </p>

      {err ? <Card className="mb-4 bg-butter text-butter-ink">{err}</Card> : null}

      <div className="flex flex-col gap-4">
        <Field label="Subject">
          <input value={subject} onChange={(e) => setSubject(e.target.value)} onBlur={save} />
        </Field>
        <Field label="Body">
          <textarea rows={10} value={body} onChange={(e) => setBody(e.target.value)} onBlur={save} />
        </Field>

        <label className="flex cursor-pointer items-center justify-between rounded-card border border-line bg-white px-4 py-3">
          <span className="font-semibold text-ink">Attach resume</span>
          <button
            type="button"
            onClick={toggleResume}
            className={`relative h-7 w-12 rounded-pill transition ${attachResume ? "bg-purple" : "bg-line"}`}
            aria-pressed={attachResume}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${attachResume ? "left-6" : "left-1"}`} />
          </button>
        </label>

        <div className="flex items-center justify-between gap-3">
          <PillButton variant="secondary" onClick={pass}>
            <X size={18} /> Pass
          </PillButton>
          <PillButton onClick={approveAndSend} disabled={busy === "send"}>
            {busy === "send" ? <Spinner /> : <><Send size={18} /> Approve and send</>}
          </PillButton>
        </div>
      </div>
    </div>
  );
}
