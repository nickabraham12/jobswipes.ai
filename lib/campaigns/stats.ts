import { one } from "@/lib/db/client";

export type CampaignStats = {
  sent: number;
  replied: number;
  interested: number;
  newThisWeek: number;
  readyCount: number;
  jobsFound: number;
  decisionMakers: number;
};

/**
 * Funnel counts for a campaign (scope: Sent / Replied / Interested, no opens).
 * Sent = all sent conversations; Replied = replied|interested|not_interested;
 * Interested = interested. "+N this week" = ready cards from the last 7 days.
 */
export async function campaignStats(campaignId: string): Promise<CampaignStats> {
  const row = await one<{
    sent: string;
    replied: string;
    interested: string;
    new_this_week: string;
    ready_count: string;
    jobs_found: string;
    decision_makers: string;
  }>(
    `select
       count(*) filter (where c.status in ('sent','replied','interested','not_interested','out_of_office','bounced')) as sent,
       count(*) filter (where c.status in ('replied','interested','not_interested')) as replied,
       count(*) filter (where c.status = 'interested') as interested,
       (select count(*) from matches m2 where m2.campaign_id = $1 and m2.state = 'ready' and m2.created_at > now() - interval '7 days') as new_this_week,
       (select count(*) from matches m3 where m3.campaign_id = $1 and m3.state = 'ready') as ready_count,
       (select count(*) from jobs j where j.campaign_id = $1) as jobs_found,
       (select count(*) from matches m4 where m4.campaign_id = $1 and m4.contact_email is not null) as decision_makers
     from matches m
     left join conversations c on c.match_id = m.id
     where m.campaign_id = $1`,
    [campaignId],
  );
  return {
    sent: Number(row?.sent ?? 0),
    replied: Number(row?.replied ?? 0),
    interested: Number(row?.interested ?? 0),
    newThisWeek: Number(row?.new_this_week ?? 0),
    readyCount: Number(row?.ready_count ?? 0),
    jobsFound: Number(row?.jobs_found ?? 0),
    decisionMakers: Number(row?.decision_makers ?? 0),
  };
}
