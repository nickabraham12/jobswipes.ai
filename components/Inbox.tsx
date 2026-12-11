"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, postJson, patchJson } from "@/lib/client/api";
import { Skeleton, StatusPill, Avatar, PillButton } from "@/components/ui";
import { SendIcon } from "@/components/AuthForm";
import { safeExternalUrl } from "@/lib/safe-url";

type Convo = {
  id: string;
  status: string;
  unread: boolean;
  last_message_at: string | null;
  contact_name: string;
  contact_title: string;
  contact_linkedin_url: string | null;
  draft_subject: string;
  company_name: string;
  job_title: string;
  last_direction: string | null;
  last_body: string | null;
  last_classification: string | null;
};

type Message = {
  id: string;
  direction: string;
  subject: string | null;
  body: string | null;
  sent_at: string | null;
  received_at: string | null;
  classification: string | null;
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "replied", label: "Replied" },
  { id: "interested", label: "Interested" },
  { id: "sent", label: "Sent" },
];

const CHIPS: { id: "times" | "booking" | "team"; label: string }[] = [
  { id: "times", label: "Suggest times" },
  { id: "booking", label: "Send booking link" },
  { id: "team", label: "Ask about the team" },
];

/**
 * Inbox (M11 / M12 / D6).
 * Mobile: `/inbox` is the list, `/inbox/[id]` is the thread.
 * Desktop ≥768px: two panes in one card, list left (300px) + thread right.
 */
export function InboxView({ selectedId }: { selectedId?: string }) {
  const [filter, setFilter] = useState("all");
  const [list, setList] = useState<Convo[] | null>(null);

  useEffect(() => {
    setList(null);
    api<{ conversations: Convo[] }>(`/api/conversations?filter=${filter}`)
      .then((d) => setList(d.conversations))
      .catch(() => setList([]));
  }, [filter]);

  const activeId = selectedId ?? list?.[0]?.id;

  return (
    <div>
      <h1 className={`mb-4 font-display text-[30px] font-extrabold text-ink lg:text-[28px] ${selectedId ? "hidden lg:block" : ""}`}>Inbox</h1>

      <div className="lg:grid lg:h-[calc(100vh-170px)] lg:min-h-[520px] lg:grid-cols-[300px_minmax(0,1fr)] lg:overflow-hidden lg:rounded-card lg:border-[1.5px] lg:border-line lg:bg-white">
        {/* List pane */}
        <div className={`${selectedId ? "hidden lg:flex" : "flex"} flex-col lg:min-h-0 lg:border-r-[1.5px] lg:border-line`}>
          <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto lg:mb-0 lg:border-b-[1.5px] lg:border-line lg:px-3 lg:py-3">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`shrink-0 rounded-pill border-[1.5px] font-semibold transition ${
                  filter === f.id ? "border-brand bg-brand text-white" : "border-blush-line bg-white text-ink"
                } min-h-[44px] px-5 text-[15px] lg:min-h-[30px] lg:px-3 lg:text-[11px]`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {!list ? (
              <ul className="flex flex-col gap-3 lg:gap-0 lg:divide-y lg:divide-line" aria-hidden>
                {Array.from({ length: 5 }).map((_, i) => (
                  <li key={i} className="flex gap-3 rounded-[20px] border-[1.5px] border-line bg-white px-4 py-4 lg:rounded-none lg:border-0 lg:px-3 lg:py-3">
                    <Skeleton className="h-[52px] w-[52px] rounded-full lg:h-9 lg:w-9" />
                    <div className="min-w-0 flex-1">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="mt-2 h-3 w-40" />
                      <Skeleton className="mt-2 h-3 w-full max-w-[220px]" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : list.length === 0 ? (
              <div className="rounded-card border-[1.5px] border-line bg-white p-6 text-center text-[15px] text-body lg:border-0">
                Nothing here yet. Swiped-right emails show up here.
              </div>
            ) : (
              <ul className="flex flex-col gap-3 lg:gap-0 lg:divide-y lg:divide-line">
                {list.map((c) => {
                  const active = c.id === activeId;
                  const highlight = c.unread || c.status === "interested" || c.status === "replied";
                  return (
                    <li key={c.id}>
                      <Link
                        href={`/inbox/${c.id}`}
                        className={`flex gap-3 rounded-[20px] border-[1.5px] bg-white px-4 py-4 text-ink lg:rounded-none lg:border-0 lg:px-3 lg:py-3 ${
                          highlight ? "border-brand" : "border-line"
                        } ${active ? "lg:bg-blush" : "lg:bg-white"}`}
                      >
                        <Avatar size={52} name={c.contact_name} className="lg:!h-9 lg:!w-9" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className={`truncate text-[18px] lg:text-[13px] ${c.unread ? "font-semibold" : "font-medium"}`}>{c.contact_name}</span>
                            <span className="shrink-0 font-mono text-[13px] text-body lg:text-[10px]">{when(c.last_message_at)}</span>
                          </div>
                          <div className="truncate text-[15px] text-body lg:text-[11px]">
                            {c.contact_title} · {c.company_name}
                          </div>
                          <p className={`mt-1 line-clamp-2 text-[15px] lg:text-[11px] ${c.unread ? "font-semibold text-ink" : "text-ink"}`}>{preview(c)}</p>
                          <div className="mt-2 flex items-center gap-2 lg:mt-1.5">
                            <StatusPill status={c.status} />
                            {c.unread ? <span className="h-2 w-2 rounded-full bg-accent" /> : null}
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Thread pane */}
        <div className={`${selectedId ? "block" : "hidden lg:block"} lg:min-h-0`}>
          {activeId ? <Thread key={activeId} id={activeId} embedded={!selectedId} /> : <div className="hidden h-full items-center justify-center text-[13px] text-body lg:flex">Pick a conversation</div>}
        </div>
      </div>
    </div>
  );
}

function preview(c: Convo) {
  if (c.last_classification === "out_of_office") return `Auto-reply · ${trim(c.last_body) || "out of office"}. Not counted as a reply.`;
  if (c.last_direction === "in" && c.last_body) return `${c.contact_name.split(" ")[0]}: ${trim(c.last_body)}`;
  return `You: ${c.job_title || c.draft_subject}`;
}
function trim(s: string | null) {
  if (!s) return "";
  return s.replace(/\s+/g, " ").trim().slice(0, 140);
}
function when(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    const h = d.getHours();
    const m = d.getMinutes().toString().padStart(2, "0");
    return `${h % 12 || 12}:${m}${h < 12 ? "a" : "p"}`;
  }
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return "Yest";
  return d.toLocaleDateString(undefined, { weekday: "short" });
}

/** One conversation thread (M12 / right pane of D6). */
export function Thread({ id, embedded }: { id: string; embedded?: boolean }) {
  const router = useRouter();
  const [convo, setConvo] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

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
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages]);

  if (convo === null)
    return (
      <div className="flex flex-col gap-4 p-4" aria-hidden>
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-full" />
          <div>
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-2 h-3 w-48" />
          </div>
        </div>
        <Skeleton className="ml-auto h-28 w-3/4 rounded-[20px]" />
        <Skeleton className="h-20 w-2/3 rounded-[20px]" />
      </div>
    );
  if (!convo) return <p className="p-4 text-body">Not found.</p>;

  async function mark(status: "interested" | "not_interested") {
    await patchJson(`/api/conversations/${id}`, { status });
    load();
    router.refresh();
  }
  async function suggest(kind: "times" | "booking" | "team") {
    setBusy(kind);
    try {
      const { draft } = await postJson<{ draft: string }>(`/api/conversations/${id}/suggest`, { kind });
      setDraft(draft);
    } finally {
      setBusy(null);
    }
  }
  async function reply() {
    if (!draft.trim()) return;
    setBusy("send");
    try {
      await postJson(`/api/conversations/${id}/reply`, { body: draft });
      setDraft("");
      await load();
    } finally {
      setBusy(null);
    }
  }

  const first = convo.contact_name.split(" ")[0];
  const mobileFull = !embedded;

  return (
    <div className={`flex flex-col ${mobileFull ? "-mx-5 -mt-6 h-[100dvh] sm:-mx-6 md:-mx-7 md:-mt-8 lg:mx-0 lg:mt-0 lg:h-full" : "h-full"} bg-paper-2 lg:bg-white`}>
      {/* Header */}
      <header className="flex items-center gap-3 bg-paper px-4 pt-4 lg:border-b-[1.5px] lg:border-line lg:bg-white lg:px-4 lg:py-3">
        <button type="button" onClick={() => router.push("/inbox")} aria-label="Back to inbox" className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-ink lg:hidden">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <Avatar size={48} name={convo.contact_name} className="lg:!h-9 lg:!w-9" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[18px] font-semibold text-ink lg:text-[14px]">{convo.contact_name}</div>
          <div className="truncate text-[14px] text-body lg:text-[11px]">
            {convo.contact_title} · {convo.company_name}
          </div>
        </div>
        {safeExternalUrl(convo.contact_linkedin_url) ? (
          <a
            href={safeExternalUrl(convo.contact_linkedin_url)}
            target="_blank"
            rel="noreferrer"
            aria-label="LinkedIn profile"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-blush-line bg-white text-[14px] font-bold text-brand lg:hidden"
          >
            in
          </a>
        ) : null}
        <div className="hidden items-center gap-2 lg:flex">
          <MarkButtons status={convo.status} mark={mark} compact />
        </div>
      </header>
      <div className="flex items-center gap-3 bg-paper px-5 pb-3 pt-2 lg:hidden">
        <span className="label-mono !text-ink">Mark as</span>
        <MarkButtons status={convo.status} mark={mark} />
      </div>

      {/* Messages */}
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 lg:px-5">
        {messages.map((m, idx) => {
          const out = m.direction === "out";
          const ooo = m.classification === "out_of_office";
          const ts = m.sent_at ?? m.received_at;
          const prev = messages[idx - 1];
          const showDay = !prev || dayKey(prev.sent_at ?? prev.received_at) !== dayKey(ts);
          return (
            <div key={m.id} className={`mb-3 flex flex-col ${out ? "items-end" : "items-start"}`}>
              {showDay ? (
                <div className="label-mono mb-3 w-full text-center !text-[11px]">
                  {dayLabel(ts)}
                  {out && idx === 0 && convo.job_title ? ` · ${convo.job_title} role` : ""}
                </div>
              ) : null}
              <div
                className={`max-w-[88%] rounded-[20px] px-4 py-3.5 text-[16px] leading-relaxed lg:max-w-[80%] lg:text-[13px] ${
                  out ? "bg-brand text-white" : ooo ? "bg-butter text-butter-ink" : "border-[1.5px] border-line bg-white text-ink"
                }`}
              >
                {out && m.subject ? <div className="mb-1.5 text-[15px] font-semibold lg:text-[12px]">{m.subject}</div> : null}
                <p className="whitespace-pre-line">{m.body}</p>
                {out && convo.attach_resume ? <span className="mt-2 inline-block rounded-[8px] bg-white/15 px-2.5 py-1 text-[12px] lg:text-[10px]">Resume.pdf</span> : null}
              </div>
              {out ? <div className="mt-1 text-[13px] text-body lg:text-[10px]">Sent {timeLabel(ts)} from your inbox</div> : null}
              {ooo ? <div className="mt-1 text-[13px] text-body lg:text-[10px]">Auto-reply · not counted as a reply</div> : null}
            </div>
          );
        })}
      </div>

      {/* Composer */}
      <div className="border-t-[1.5px] border-line bg-paper px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 lg:bg-white lg:px-5 lg:py-4">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-3">
          <span className="label-mono shrink-0">AI replies</span>
          {CHIPS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => suggest(ch.id)}
              disabled={!!busy}
              className="shrink-0 rounded-pill bg-blush px-4 py-2 text-[15px] font-semibold text-brand disabled:opacity-50 lg:px-3 lg:py-1 lg:text-[11px]"
            >
              {busy === ch.id ? "…" : ch.label}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-3">
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Reply to ${first}…`}
            className="!min-h-[88px] flex-1 !rounded-[20px] lg:!min-h-[64px] lg:!rounded-[14px] lg:text-[13px]"
          />
          <button
            type="button"
            onClick={reply}
            disabled={busy === "send" || !draft.trim()}
            aria-label="Send reply"
            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand text-white disabled:opacity-40 lg:hidden"
          >
            <SendIcon size={20} />
          </button>
          <PillButton size="sm" onClick={reply} disabled={busy === "send" || !draft.trim()} className="hidden lg:inline-flex">
            Send
          </PillButton>
        </div>
      </div>
    </div>
  );
}

function MarkButtons({ status, mark, compact }: { status: string; mark: (s: "interested" | "not_interested") => void; compact?: boolean }) {
  const base = compact ? "min-h-[30px] px-3 text-[11px]" : "min-h-[40px] px-4 text-[15px]";
  return (
    <>
      <button
        type="button"
        onClick={() => mark("interested")}
        className={`rounded-pill border-[1.5px] font-semibold ${base} ${status === "interested" ? "border-mint bg-mint text-mint-ink" : "border-mint bg-white text-mint-ink"}`}
      >
        Interested
      </button>
      <button
        type="button"
        onClick={() => mark("not_interested")}
        className={`rounded-pill border-[1.5px] font-semibold ${base} ${status === "not_interested" ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`}
      >
        Not interested
      </button>
    </>
  );
}

function dayKey(iso: string | null) {
  return iso ? new Date(iso).toDateString() : "";
}
function dayLabel(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return `Today ${timeLabel(iso)}`;
  return d.toLocaleDateString(undefined, { weekday: "short" });
}
function timeLabel(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, "0");
  const day = d.toDateString() === new Date().toDateString() ? "" : d.toLocaleDateString(undefined, { weekday: "short" }) + " ";
  return `${day}${h % 12 || 12}:${m}${h < 12 ? "a" : "p"}`;
}
