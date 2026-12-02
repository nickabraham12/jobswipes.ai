"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { Card, Spinner, StatusPill } from "@/components/ui";

type Convo = {
  id: string;
  status: string;
  unread: boolean;
  last_message_at: string | null;
  contact_name: string;
  contact_title: string;
  draft_subject: string;
  company_name: string;
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "replied", label: "Replied" },
  { id: "interested", label: "Interested" },
  { id: "sent", label: "Sent" },
];

export default function InboxPage() {
  const [filter, setFilter] = useState("all");
  const [list, setList] = useState<Convo[] | null>(null);

  useEffect(() => {
    setList(null);
    api<{ conversations: Convo[] }>(`/api/conversations?filter=${filter}`)
      .then((d) => setList(d.conversations))
      .catch(() => setList([]));
  }, [filter]);

  return (
    <div>
      <h1 className="mb-4 text-2xl">Inbox</h1>

      <div className="mb-4 flex gap-2 overflow-x-auto">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-pill border-[1.5px] px-4 py-2 text-sm font-medium ${
              filter === f.id ? "border-purple bg-purple text-white" : "border-lav-line bg-white text-body"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {!list ? (
        <Spinner label="Loading inbox" />
      ) : list.length === 0 ? (
        <Card className="text-center text-body">Nothing here yet. Swiped-right emails show up here.</Card>
      ) : (
        <div className="flex flex-col gap-2">
          {list.map((c) => (
            <Link key={c.id} href={`/inbox/${c.id}`}>
              <div className="flex items-center gap-3 rounded-card border border-line bg-white px-4 py-3 transition hover:border-lav-line">
                {c.unread ? <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-orchid" /> : <span className="w-2.5" />}
                <div className="min-w-0 flex-1">
                  <div className={`truncate ${c.unread ? "font-semibold text-ink" : "text-ink"}`}>
                    {c.contact_name} · {c.company_name}
                  </div>
                  <div className="truncate text-sm lowercase text-body">{c.draft_subject}</div>
                </div>
                <StatusPill status={c.status} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
