import { z } from "zod";
import { many, one } from "@/lib/db/client";
import { campaignStats } from "@/lib/campaigns/stats";
import { error, json, withUser } from "@/lib/http";
import { dispatchPull } from "@/lib/jobs/dispatch";

/** Per-user cap on active campaigns, to bound third-party API spend. */
const MAX_ACTIVE_CAMPAIGNS = 25;

type CampaignRow = {
  id: string;
  role: string;
  location: string | null;
  industry: string | null;
  posted_window: string;
  company_sizes: string[];
  require_recent_funding: boolean;
  require_headcount_growth: boolean;
  status: string;
  next_pull_at: string | null;
  last_pulled_at: string | null;
};

/** List campaigns with funnel counts and the "+N this week" badge. */
export const GET = withUser(async (user) => {
  const rows = await many<CampaignRow>(
    `select id, role, location, industry, posted_window, company_sizes, require_recent_funding,
       require_headcount_growth, status, next_pull_at, last_pulled_at
     from campaigns where user_id = $1 order by created_at desc`,
    [user.id],
  );
  const withCounts = await Promise.all(
    rows.map(async (c) => ({ ...c, stats: await campaignStats(c.id) })),
  );
  return json({ campaigns: withCounts });
});

const Create = z.object({
  role: z.string().min(1),
  location: z.string().optional(),
  industry: z.string().optional(),
  posted_window: z.enum(["24h", "7d", "30d"]).default("7d"),
  company_sizes: z.array(z.string()).default([]),
  require_recent_funding: z.boolean().default(false),
  require_headcount_growth: z.boolean().default(false),
});

/** Create a campaign and start the first pull. */
export const POST = withUser(async (user, req) => {
  const body = Create.parse(await req.json());

  const active = await one<{ n: number }>(
    `select count(*)::int as n from campaigns where user_id = $1 and status = 'active'`,
    [user.id],
  );
  if ((active?.n ?? 0) >= MAX_ACTIVE_CAMPAIGNS) {
    return error(429, `You've reached the maximum of ${MAX_ACTIVE_CAMPAIGNS} active campaigns.`);
  }

  const row = await one<{ id: string }>(
    `insert into campaigns (user_id, role, location, industry, posted_window, company_sizes, require_recent_funding, require_headcount_growth, status, next_pull_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,'active', now() + interval '7 days') returning id`,
    [
      user.id,
      body.role,
      body.location ?? null,
      body.industry ?? null,
      body.posted_window,
      JSON.stringify(body.company_sizes),
      body.require_recent_funding,
      body.require_headcount_growth,
    ],
  );
  const id = row!.id;
  // Kick off the first pull (inline in dev; enqueued in prod).
  await dispatchPull(id);
  return json({ id }, { status: 201 });
});
