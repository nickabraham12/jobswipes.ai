"use client";

import { useEffect, useState } from "react";
import { Plus, Pause, Play, ArrowRight } from "lucide-react";
import { api, patchJson } from "@/lib/client/api";
import { PillButton, PillLink, Card, Spinner, MonoLabel } from "@/components/ui";

type Stats = {
  sent: number;
  replied: number;
  interested: number;
  newThisWeek: number;
  readyCount: number;
  jobsFound: number;
  decisionMakers: number;
};
type Campaign = {
  id: string;
  role: string;
  location: string | null;
  industry: string | null;
  posted_window: string;
  status: string;
  next_pull_at: string | null;
  stats: Stats;
};

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);

  async function load() {
    const d = await api<{ campaigns: Campaign[] }>("/api/campaigns");
    setCampaigns(d.campaigns);
  }
  useEffect(() => {
    load().catch(() => setCampaigns([]));
  }, []);

  async function toggle(c: Campaign) {
    await patchJson(`/api/campaigns/${c.id}`, { status: c.status === "active" ? "paused" : "active" });
    load();
  }

  if (!campaigns) return <Spinner label="Loading campaigns" />;

  return (
    <div>
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl">Campaigns</h1>
        <PillLink href="/campaigns/new">
          <Plus size={18} /> New campaign
        </PillLink>
      </header>

      {campaigns.length === 0 ? (
        <Card className="text-center">
          <p className="mb-4 text-body">Create your first campaign to start swiping.</p>
          <PillLink href="/campaigns/new">
            <Plus size={18} /> New campaign
          </PillLink>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {campaigns.map((c) => (
            <Card key={c.id}>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg">{c.role}</h2>
                  <p className="text-sm text-body">
                    {[c.location, c.industry, windowLabel(c.posted_window)].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {c.stats.newThisWeek > 0 ? (
                  <span className="rounded-pill bg-lavender px-3 py-1 text-xs font-semibold text-purple">
                    +{c.stats.newThisWeek} this week
                  </span>
                ) : null}
              </div>

              <div className="my-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-body">
                <span>
                  <span className="font-semibold text-ink">{c.stats.jobsFound}</span> jobs found
                </span>
                <span>
                  <span className="font-semibold text-ink">{c.stats.decisionMakers}</span> decision makers
                </span>
                <span>
                  <span className="font-semibold text-ink">{c.stats.readyCount}</span> ready to swipe
                </span>
              </div>

              <div className="my-4 grid grid-cols-3 gap-2 text-center">
                <Stat label="Sent" value={c.stats.sent} />
                <Stat label="Replied" value={c.stats.replied} />
                <Stat label="Interested" value={c.stats.interested} />
              </div>

              <div className="flex items-center justify-between">
                <MonoLabel>
                  {c.status === "paused" ? "Paused" : `Next pull ${nextPull(c.next_pull_at)}`}
                </MonoLabel>
                <div className="flex gap-2">
                  <PillButton variant="secondary" onClick={() => toggle(c)}>
                    {c.status === "active" ? <Pause size={16} /> : <Play size={16} />}
                    {c.status === "active" ? "Pause" : "Resume"}
                  </PillButton>
                  <PillLink href={`/campaigns/${c.id}/deck`}>
                    Deck <ArrowRight size={16} />
                  </PillLink>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-card bg-paper-2 py-3">
      <div className="text-xl font-semibold text-ink">{value}</div>
      <div className="label-mono">{label}</div>
    </div>
  );
}

function windowLabel(w: string) {
  return w === "24h" ? "Past 24h" : w === "30d" ? "Past 30 days" : "Past 7 days";
}
function nextPull(iso: string | null) {
  if (!iso) return "soon";
  const days = Math.round((Date.parse(iso) - Date.now()) / 86400000);
  return days <= 0 ? "due" : `in ${days}d`;
}
