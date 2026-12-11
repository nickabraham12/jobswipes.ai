import { eligibleAngles } from "@/lib/ai/angles";
import { writeEmail } from "@/lib/ai/writer";
import type { WriterInput } from "@/lib/ai/types";
import { many, one, exec } from "@/lib/db/client";
import { jobSource } from "@/lib/providers/apify";
import { emailVerifier } from "@/lib/providers/neverbounce";
import type { CompanyData, ContactData, JobPost } from "@/lib/providers/types";
import { zoomInfo } from "@/lib/providers/zoominfo";

type Campaign = {
  id: string;
  user_id: string;
  role: string;
  location: string | null;
  posted_window: "24h" | "7d" | "30d";
  company_sizes: string[];
  require_recent_funding: boolean;
  require_headcount_growth: boolean;
  status: string;
};

const SIZE_BUCKETS: Record<string, [number, number]> = {
  "1-10": [1, 10],
  "11-50": [11, 50],
  "51-200": [51, 200],
  "201-1000": [201, 1000],
  "1000+": [1000, Infinity],
};

function sizeMatches(employees: number | null, buckets: string[]): boolean {
  if (!buckets.length) return true;
  if (employees == null) return false;
  return buckets.some((b) => {
    const range = SIZE_BUCKETS[b];
    return range && employees >= range[0] && employees <= range[1];
  });
}

/** Map a job role to the ZoomInfo department we should search for the hirer. */
function departmentForRole(role: string): string {
  const r = role.toLowerCase();
  if (/sdr|bdr|sales|account exec|\bae\b|business development|revenue|quota|gtm/.test(r)) return "Sales";
  if (/market|growth|demand|brand|content|seo|lifecycle/.test(r)) return "Marketing";
  if (/engineer|developer|software|data|devops|platform|infra|backend|frontend/.test(r)) return "Engineering";
  if (/product manager|product owner|\bpm\b|product/.test(r)) return "Product Management";
  if (/recruit|talent|people|\bhr\b|human resources/.test(r)) return "Human Resources";
  if (/finance|account|controller|\bfp&a\b/.test(r)) return "Finance";
  if (/design|\bux\b|\bui\b/.test(r)) return "Design";
  if (/customer success|support|\bcsm\b/.test(r)) return "Customer Service";
  return "Sales";
}

/** Phrases from the real job description, for the writer's JOB.summary facts. */
function summarize(description: string | null): string[] {
  if (!description) return [];
  const clean = description.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  return clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
}

function domainOf(website: string | null): string | null {
  if (!website) return null;
  return website
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .toLowerCase();
}

/** Pick one decision maker and record which rule chose them. */
async function pickContact(
  userId: string,
  job: JobPost,
  company: CompanyData,
  role: string,
): Promise<{ contact: ContactData; rule: string } | null> {
  const zi = zoomInfo();
  const dept = departmentForRole(role);

  // 1. Hiring team on the post.
  const poster = job.hiringTeam[0];
  if (poster && /manager|head|vp|chief|director|lead|founder/i.test(poster.title)) {
    const found = await zi.searchContact(userId, company.zoominfoCompanyId, { name: poster.name });
    if (found) {
      const enriched = await zi.enrichContact(userId, found.zoominfoPersonId);
      if (enriched?.email) return { contact: enriched, rule: "hiring_team" };
    }
  }

  // 2. Leader of the team (org chart).
  const org = await zi.orgChart(userId, company.zoominfoCompanyId, dept);
  const leader = org.find((p) => /VP|C-Level|Director/i.test(p.managementLevel ?? ""));
    if (leader) {
    const found = await zi.searchContact(userId, company.zoominfoCompanyId, {
      name: leader.name,
      department: leader.department ?? undefined,
      managementLevel: leader.managementLevel ?? undefined,
    });
    if (found) {
      const enriched = await zi.enrichContact(userId, found.zoominfoPersonId);
      if (enriched?.email) return { contact: enriched, rule: "team_leader" };
    }
  }

  // 3. Most senior over the function.
  for (const level of ["VP", "C-Level"]) {
    const found = await zi.searchContact(userId, company.zoominfoCompanyId, {
      department: dept,
      managementLevel: level,
    });
    if (found) {
      const enriched = await zi.enrichContact(userId, found.zoominfoPersonId);
      if (enriched?.email) return { contact: enriched, rule: "most_senior" };
    }
  }
  return null;
}

/**
 * Backend workflow 2: turn one campaign search into ready deck cards.
 * Pull -> company match/filter -> decision maker -> verify -> signals -> draft.
 */
export async function runCampaignPull(campaignId: string): Promise<{ ready: number }> {
  const campaign = await one<Campaign>(`select * from campaigns where id = $1`, [campaignId]);
  if (!campaign || campaign.status !== "active") return { ready: 0 };

  const profile = await one<{
    default_roles: string[];
    wins: string[];
    tone: string;
    linkedin_url: string | null;
    attach_resume: boolean;
    profile_review: { highlights?: string[] } | null;
  }>(`select default_roles, wins, tone, linkedin_url, attach_resume, profile_review from profiles where user_id = $1`, [campaign.user_id]);

  const user = await one<{ name: string | null }>(`select name from users where id = $1`, [campaign.user_id]);
  const firstName = (user?.name ?? "there").split(/\s+/)[0];

  const jobs = await jobSource().pullJobs({
    userId: campaign.user_id,
    keywords: campaign.role,
    location: campaign.location,
    postedWindow: campaign.posted_window,
    maxItems: 120,
  });

  const zi = zoomInfo();
  const verifier = emailVerifier();
  let ready = 0;

  for (const job of jobs) {
    if (job.isExpired) continue;

    // Dedup: one linkedin job id per campaign.
    const existing = await one(`select id from jobs where campaign_id = $1 and linkedin_job_id = $2`, [campaignId, job.linkedinJobId]);
    if (existing) continue;

    // Skip companies the user already sent to.
    const already = await one(
      `select 1 from matches m join jobs j on j.id = m.job_id
       where m.user_id = $1 and j.company_name = $2 and m.state in ('queued','sent')`,
      [campaign.user_id, job.companyName],
    );
    if (already) continue;

    const jobRow = await one<{ id: string }>(
      `insert into jobs (campaign_id, linkedin_job_id, title, company_name, company_website, company_linkedin_url, location, posted_at, job_url, description, hiring_team, raw)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
      [
        campaignId,
        job.linkedinJobId,
        job.title,
        job.companyName,
        job.companyWebsite,
        job.companyLinkedinUrl,
        job.location,
        job.postedAt,
        job.jobUrl,
        job.description,
        JSON.stringify(job.hiringTeam),
        JSON.stringify(job),
      ],
    );

    const domain = domainOf(job.companyWebsite);
    if (!domain) continue;

    // Company cache (reused across users), 30-day freshness.
    let company = await one<CompanyData & { id: string }>(
      `select id, zoominfo_company_id as "zoominfoCompanyId", name, domain, employees,
         revenue_range as "revenueRange", last_funding as "lastFunding", one_year_growth as "oneYearGrowth",
         news, scoops, org_chart as "orgChart"
       from companies where domain = $1 and enriched_at > now() - interval '30 days'`,
      [domain],
    );

    if (!company) {
      const fetched = await zi.companyByDomain(campaign.user_id, domain);
      if (!fetched) continue;
      const signals = await zi.signals(campaign.user_id, fetched.zoominfoCompanyId);
      fetched.scoops = signals.length ? signals.map((s) => ({ type: s.type, date: s.date, line: s.line })) : fetched.scoops;
      const row = await one<{ id: string }>(
        `insert into companies (zoominfo_company_id, name, domain, employees, revenue_range, last_funding, one_year_growth, news, scoops, enriched_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9, now())
         on conflict (domain) do update set employees = excluded.employees, enriched_at = now()
         returning id`,
        [
          fetched.zoominfoCompanyId,
          fetched.name,
          domain,
          fetched.employees,
          fetched.revenueRange,
          fetched.lastFunding ? JSON.stringify(fetched.lastFunding) : null,
          fetched.oneYearGrowth,
          JSON.stringify(fetched.news),
          JSON.stringify(fetched.scoops),
        ],
      );
      company = { ...fetched, id: row!.id };
    }

    // Campaign filters.
    if (!sizeMatches(company.employees, campaign.company_sizes)) continue;
    if (campaign.require_recent_funding && !company.lastFunding) continue;
    if (campaign.require_headcount_growth && !(company.oneYearGrowth && company.oneYearGrowth > 0)) continue;

    const picked = await pickContact(campaign.user_id, job, company, campaign.role);
    if (!picked) continue;

    // Skip addresses already known to bounce (global list). Saves a verifier
    // call and avoids re-surfacing a contact that previously hard-bounced.
    if (picked.contact.email) {
      const bounced = await one(`select 1 from bad_emails where email = $1`, [picked.contact.email.toLowerCase()]);
      if (bounced) continue;
    }

    const emailStatus = picked.contact.email
      ? await verifier.check(campaign.user_id, picked.contact.email)
      : "unknown";

    if (emailStatus !== "valid") {
      await exec(
        `insert into matches (campaign_id, job_id, company_id, user_id, contact_name, contact_title, contact_email, contact_rule, email_status, state, fail_reason)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'failed','email not verified')`,
        [campaignId, jobRow!.id, company.id, campaign.user_id, picked.contact.name, picked.contact.title, picked.contact.email, picked.rule, emailStatus],
      );
      continue;
    }

    const signals = (company.scoops ?? []).slice(0, 2);

    const input: WriterInput = {
      sender: {
        first_name: firstName,
        target_roles: profile?.default_roles ?? [campaign.role],
        wins: profile?.wins ?? [],
        profile_highlights: profile?.profile_review?.highlights ?? [],
        tone: profile?.tone ?? "warm",
        linkedin_url: profile?.linkedin_url ?? null,
        resume_attached: profile?.attach_resume ?? false,
      },
      sender_history: { past_employers: [], schools: [], industries: [] },
      job: {
        title: job.title,
        company: job.companyName,
        location: job.location,
        posted_days_ago: job.postedAt ? Math.round((Date.now() - Date.parse(job.postedAt)) / 86400000) : 0,
        summary: summarize(job.description),
      },
      contact: {
        first_name: picked.contact.name.split(/\s+/)[0],
        title: picked.contact.title,
        contact_rule: picked.rule as WriterInput["contact"]["contact_rule"],
        past_employers: picked.contact.pastEmployers,
        school: picked.contact.school,
      },
      company: {
        employees: company.employees,
        one_year_growth: company.oneYearGrowth,
        funding: company.lastFunding ? { round: company.lastFunding.round, date: company.lastFunding.date } : null,
        scoops: signals,
        news: company.news ?? [],
      },
      shared: {
        // Only a genuine overlap between the sender's and contact's histories.
        same_past_employer:
          picked.contact.pastEmployers.find((e) =>
            (profile?.wins ?? []).some((w) => w.toLowerCase().includes(e.toLowerCase())),
          ) ?? null,
        same_school: null,
        same_industry: null,
      },
      recent: await recentFor(campaign.user_id),
    };

    void eligibleAngles(input); // (eligibility is recomputed inside writeEmail)
    const result = await writeEmail(input, campaign.user_id);

    if (!result.ok) {
      await exec(
        `insert into matches (campaign_id, job_id, company_id, user_id, contact_name, contact_title, contact_email, contact_linkedin_url, contact_rule, zoominfo_person_id, email_status, signals, state, fail_reason)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'valid',$11,'failed',$12)`,
        [campaignId, jobRow!.id, company.id, campaign.user_id, picked.contact.name, picked.contact.title, picked.contact.email, picked.contact.linkedinUrl, picked.rule, picked.contact.zoominfoPersonId, JSON.stringify(signals), result.reason],
      );
      continue;
    }

    await exec(
      `insert into matches (campaign_id, job_id, company_id, user_id, contact_name, contact_title, contact_email, contact_linkedin_url, contact_rule, zoominfo_person_id, email_status, signals, angle, facts_used, draft_subject, draft_body, state)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'valid',$11,$12,$13,$14,$15,'ready')`,
      [
        campaignId,
        jobRow!.id,
        company.id,
        campaign.user_id,
        picked.contact.name,
        picked.contact.title,
        picked.contact.email,
        picked.contact.linkedinUrl,
        picked.rule,
        picked.contact.zoominfoPersonId,
        JSON.stringify(signals),
        result.output.angle,
        JSON.stringify(result.output.facts_used),
        result.output.subject,
        result.output.body,
      ],
    );
    ready++;
  }

  await exec(`update campaigns set last_pulled_at = now(), next_pull_at = now() + interval '7 days' where id = $1`, [campaignId]);
  return { ready };
}

async function recentFor(userId: string): Promise<WriterInput["recent"]> {
  const rows = await many<{ angle: string | null; draft_subject: string | null; draft_body: string | null }>(
    `select angle, draft_subject, draft_body from matches where user_id = $1 and angle is not null order by created_at desc limit 10`,
    [userId],
  );
  return {
    angles: rows.map((r) => r.angle!).filter(Boolean),
    subjects: rows.map((r) => r.draft_subject!).filter(Boolean),
    openings: rows.map((r) => (r.draft_body ?? "").split("\n")[0]).filter(Boolean),
  };
}
