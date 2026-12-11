import { many, one } from "@/lib/db/client";
import { campaignStats } from "@/lib/campaigns/stats";
import { json, error, withUser } from "@/lib/http";
import { sentToday } from "@/lib/sending/window";

/** Next ready cards (paged, 10 at a time) + pull status + daily-limit state. */
export const GET = withUser(async (user, req, ctx) => {
  const { id } = await ctx.params;
  const campaign = await one<{ id: string; last_pulled_at: string | null }>(
    `select id, last_pulled_at from campaigns where id = $1 and user_id = $2`,
    [id, user.id],
  );
  if (!campaign) return error(404, "not found");

  const url = new URL(req.url);
  const rawOffset = Number(url.searchParams.get("offset") ?? 0);
  const offset = Math.max(0, Math.floor(Number.isFinite(rawOffset) ? rawOffset : 0));

  const cards = await many(
    `select m.id, m.contact_name, m.contact_title, m.contact_rule, m.email_status, m.contact_linkedin_url,
            m.angle, m.facts_used, m.draft_subject, m.draft_body, m.signals,
            j.title as job_title, j.company_name, j.company_website, j.job_url, j.posted_at, j.location as job_location,
            co.employees, co.revenue_range, co.last_funding, co.one_year_growth, co.news, co.scoops, co.org_chart
     from matches m
     join jobs j on j.id = m.job_id
     left join companies co on co.id = m.company_id
     where m.campaign_id = $1 and m.user_id = $2 and m.state = 'ready'
     order by m.created_at asc
     limit 10 offset $3`,
    [id, user.id, offset],
  );

  const profile = await one<{ daily_send_limit: number; attach_resume: boolean }>(
    `select daily_send_limit, attach_resume from profiles where user_id = $1`,
    [user.id],
  );
  const used = await sentToday(user.id);
  const limit = profile?.daily_send_limit ?? 25;
  const stats = await campaignStats(id);

  return json({
    cards: cards.map((c: any) => ({ ...c, attach_resume: profile?.attach_resume ?? false })),
    building: campaign.last_pulled_at === null,
    stats,
    dailyLimitReached: used >= limit,
    sentToday: used,
    dailyLimit: limit,
  });
});
