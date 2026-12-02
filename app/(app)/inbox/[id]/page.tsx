"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { api, postJson, patchJson } from "@/lib/client/api";
import { PillButton, Card, Spinner, StatusPill } from "@/components/ui";

type Message = {
  id: string;
  direction: string;
  subject: string | null;
  body: string | null;
  sent_at: string | null;
  received_at: string | null;
  classification: string | null;
};

const CHIPS: { id: "times" | "booking" | "team"; label: string }[] = [
  { id: "times", label: "Suggest times" },
  { id: "booking", label: "Send booking link" },
  { id: "team", label: "Ask about the team" },
];

export default function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [convo, setConvo] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const d = await api<{ conversation: any; messages: Message[] }>(`/api/conversations/${id}`);
    setConvo(d.conversation);
    setMessages(d.messages);
    if (d.conversation.unread) await patchJson(`/api/conversations/${id}`, { unread: false }).catch(() => {});
  }
  useEffect(() => {
    load().catch(() => setConvo(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (convo === null) return <Spinner label="Loading conversation" />;
  if (!convo) return <p className="text-body">Not found.</p>;

  async function mark(status: "interested" | "not_interested") {
    await patchJson(`/api/conversations/${id}`, { status });
    load();
  }
  async function suggest(kind: "times" | "booking" | "team") {
    const { draft } = await postJson<{ draft: string }>(`/api/conversations/${id}/suggest`, { kind });
    setDraft(draft);
  }
  async function reply() {
    if (!draft.trim()) return;
    setBusy(true);
    try {
      await postJson(`/api/conversations/${id}/reply`, { body: draft });
      setDraft("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <header className="mb-4 flex items-center justify-between">
        <button onClick={() => router.push("/inbox")} className="text-sm text-body">
          ← Inbox
        </button>
        <StatusPill status={convo.status} />
      </header>

      <div className="mb-1 text-lg font-semibold text-ink">
        {convo.contact_name} · {convo.company_name}
      </div>
      <p className="mb-4 text-sm text-body">{convo.contact_title}</p>

      <div className="mb-4 flex flex-col gap-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-card border p-4 ${
              m.direction === "out"
                ? "border-lav-line bg-lavender"
                : m.classification === "out_of_office"
                  ? "border-butter bg-butter"
                  : "border-line bg-white"
            }`}
          >
            <div className="label-mono mb-1">
              {m.direction === "out" ? "You" : convo.contact_name}
              {m.classification === "out_of_office" ? " · Out of office" : ""}
            </div>
            <p className="whitespace-pre-line text-sm text-ink">{m.body}</p>
          </div>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <PillButton variant="secondary" onClick={() => mark("interested")}>
          Mark as Interested
        </PillButton>
        <PillButton variant="ghost" onClick={() => mark("not_interested")}>
          Not interested
        </PillButton>
      </div>

      <Card>
        <div className="mb-2 flex flex-wrap gap-2">
          {CHIPS.map((ch) => (
            <button
              key={ch.id}
              onClick={() => suggest(ch.id)}
              className="rounded-pill border-[1.5px] border-lav-line px-3 py-1.5 text-xs font-medium text-purple"
            >
              {ch.label}
            </button>
          ))}
        </div>
        <textarea rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a reply…" />
        <div className="mt-2 flex justify-end">
          <PillButton onClick={reply} disabled={busy || !draft.trim()}>
            {busy ? <Spinner /> : <><Send size={16} /> Send reply</>}
          </PillButton>
        </div>
      </Card>
    </div>
  );
}
