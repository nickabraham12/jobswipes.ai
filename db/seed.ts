import { Client } from "pg";

/**
 * Deterministic seed for local development and the demo. Creates the dev user
 * (sam@example.com), a connected inbox, one active campaign, a few ready deck
 * cards, one sent conversation with an unread real reply (drives "They
 * replied!"), and one passed card. Safe to re-run (truncates first).
 */
const USER_ID = "dev-user-sam";
const EMAIL = "sam@example.com";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  const c = new Client({
    connectionString: url,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  });
  await c.connect();
  try {
    await c.query("begin");

    // Reset app data (keep schema). Order respects FKs via cascade.
    await c.query(
      `truncate users, profiles, email_accounts, oauth_states, campaigns, jobs,
       companies, matches, messages, conversations, provider_calls, bad_emails,
       webhook_events restart identity cascade`,
    );

    await c.query(
      `insert into users (id, email, name) values ($1, $2, $3)`,
      [USER_ID, EMAIL, "Sam Sample"],
    );

    await c.query(
      `insert into profiles (user_id, default_roles, wins, tone, linkedin_url,
         profile_review, onboarding_step, daily_send_limit, attach_resume)
       values ($1, $2, $3, 'warm', $4, $5, 'done', 25, true)`,
      [
        USER_ID,
        JSON.stringify(["Head of Growth", "VP Marketing"]),
        JSON.stringify([
          "grew pipeline 3x in 9 months at Acme",
          "cut CAC 40% across paid search",
          "built the first outbound program from scratch",
        ]),
        "linkedin.com/in/sam-sample",
        JSON.stringify({
          fixes: [{ title: "Headline", detail: "Lead with the 3x pipeline result." }],
          highlights: ["grew pipeline 3x in 9 months at Acme", "scaled a team from 2 to 11"],
        }),
      ],
    );

    await c.query(
      `insert into email_accounts (user_id, unipile_account_id, provider, email, status, connected_at)
       values ($1, 'mock-acct-1', 'GOOGLE', $2, 'running', now())`,
      [USER_ID, EMAIL],
    );

    // Campaign
    const camp = await c.query<{ id: string }>(
      `insert into campaigns (user_id, role, location, industry, posted_window, status, last_pulled_at, next_pull_at)
       values ($1, 'Head of Growth', 'United States', 'Software', '7d', 'active', now(), now() + interval '7 days')
       returning id`,
      [USER_ID],
    );
    const campaignId = camp.rows[0].id;

    // Companies (cache)
    const northwind = await insertCompany(c, {
      zid: "zi-northwind",
      name: "Northwind",
      domain: "northwind.com",
      employees: 320,
      revenue: "$25M-$50M",
      funding: { round: "Series B", date: "2026-10-01", amount: null },
      growth: 0.42,
      news: [{ headline: "Northwind expands into EU", date: "2026-11-10" }],
      scoops: [{ type: "funding", date: "2026-10-01", line: "Closed Series B" }],
    });
    const brightline = await insertCompany(c, {
      zid: "zi-brightline",
      name: "Brightline",
      domain: "brightline.io",
      employees: 140,
      revenue: "$10M-$25M",
      funding: null,
      growth: 0.18,
      news: [],
      scoops: [],
    });
    const cloudpeak = await insertCompany(c, {
      zid: "zi-cloudpeak",
      name: "CloudPeak",
      domain: "cloudpeak.ai",
      employees: 90,
      revenue: "$5M-$10M",
      funding: null,
      growth: 0.25,
      news: [],
      scoops: [],
    });

    // Ready deck cards
    await insertCard(c, {
      campaignId,
      companyId: northwind,
      companyName: "Northwind",
      website: "northwind.com",
      jobTitle: "Head of Growth",
      linkedinJobId: "job-northwind-1",
      contactName: "Dana Reyes",
      contactTitle: "VP Marketing",
      contactEmail: "dana@northwind.com",
      rule: "team_leader",
      angle: "funding",
      facts: ["company.funding.round", "sender.wins[0]"],
      signals: [{ type: "funding", date: "2026-10-01", line: "Series B in October" }],
      subject: "northwind's series b",
      body:
        "Dana, saw Northwind closed its Series B in October and is hiring a Head of Growth. At Acme I grew pipeline 3x in 9 months, mostly through outbound and paid search. Resume's attached in case it's useful.\nWorth a quick chat about what you need from the role?\nSam\nlinkedin.com/in/sam-sample",
      state: "ready",
    });

    await insertCard(c, {
      campaignId,
      companyId: brightline,
      companyName: "Brightline",
      website: "brightline.io",
      jobTitle: "Head of Growth",
      linkedinJobId: "job-brightline-1",
      contactName: "Marcus Lee",
      contactTitle: "Co-founder",
      contactEmail: "marcus@brightline.io",
      rule: "most_senior",
      angle: "common_ground",
      facts: ["shared.same_past_employer", "sender.wins[0]"],
      signals: [],
      subject: "fellow brightline alum",
      body:
        "Marcus, we both spent time at Brightline, so I wanted to reach out about the growth role on your team directly. I built the paid program there that grew pipeline 3x in 9 months.\nIs the role still open?\nSam\nlinkedin.com/in/sam-sample\nPS resume's attached.",
      state: "ready",
    });

    await insertCard(c, {
      campaignId,
      companyId: cloudpeak,
      companyName: "CloudPeak",
      website: "cloudpeak.ai",
      jobTitle: "Head of Growth",
      linkedinJobId: "job-cloudpeak-1",
      contactName: "Priya Shah",
      contactTitle: "CEO",
      contactEmail: "priya@cloudpeak.ai",
      rule: "most_senior",
      angle: "short",
      facts: ["sender.wins[1]"],
      signals: [],
      subject: "growth at cloudpeak",
      body:
        "Priya, I'd love to talk about the Head of Growth role at CloudPeak. At Acme I cut CAC 40% across paid search while keeping volume up.\nWould that be useful for the team?\nSam\nlinkedin.com/in/sam-sample",
      state: "ready",
    });

    // One sent card with an unread real reply -> drives inbox + "They replied!"
    const sentMatch = await insertCard(c, {
      campaignId,
      companyId: null,
      companyName: "Lumen Labs",
      website: "lumenlabs.com",
      jobTitle: "VP Marketing",
      linkedinJobId: "job-lumen-1",
      contactName: "Jordan Pike",
      contactTitle: "CEO",
      contactEmail: "jordan@lumenlabs.com",
      rule: "most_senior",
      angle: "proof",
      facts: ["sender.wins[0]"],
      signals: [],
      subject: "vp marketing at lumen labs",
      body:
        "Jordan, saw you're hiring a VP Marketing. At Acme I grew pipeline 3x in 9 months by rebuilding outbound from the ground up.\nIs this role still open?\nSam\nlinkedin.com/in/sam-sample",
      state: "sent",
    });

    // Outbound + inbound messages for the conversation
    await c.query(
      `insert into messages (match_id, user_id, direction, unipile_email_id, thread_id, subject, body, sent_at)
       values ($1, $2, 'out', 'mock-out-1', 'thread-lumen-1', $3, $4, now() - interval '2 days')`,
      [sentMatch, USER_ID, "vp marketing at lumen labs", "..."],
    );
    await c.query(
      `insert into messages (match_id, user_id, direction, unipile_email_id, thread_id, subject, body, received_at, classification)
       values ($1, $2, 'in', 'mock-in-1', 'thread-lumen-1', 're: vp marketing at lumen labs',
         'Thanks Sam, this is timely. Can you share more about the pipeline work? Happy to find time this week.',
         now() - interval '3 hours', 'reply')`,
      [sentMatch, USER_ID],
    );
    await c.query(
      `insert into conversations (match_id, user_id, status, unread, celebrated, last_message_at)
       values ($1, $2, 'replied', true, false, now() - interval '3 hours')`,
      [sentMatch, USER_ID],
    );

    // A passed card (history)
    await insertCard(c, {
      campaignId,
      companyId: null,
      companyName: "Acorn",
      website: "acorn.co",
      jobTitle: "Head of Growth",
      linkedinJobId: "job-acorn-1",
      contactName: "Riley Chen",
      contactTitle: "Head of People",
      contactEmail: "riley@acorn.co",
      rule: "hiring_team",
      angle: "short",
      facts: [],
      signals: [],
      subject: "growth at acorn",
      body: "Riley, quick note about the growth role.\nSam\nlinkedin.com/in/sam-sample",
      state: "passed",
    });

    await c.query("commit");
    console.log("seed complete. Sign in locally as", EMAIL);
  } catch (err) {
    await c.query("rollback");
    throw err;
  } finally {
    await c.end();
  }
}

async function insertCompany(
  c: Client,
  v: {
    zid: string;
    name: string;
    domain: string;
    employees: number;
    revenue: string;
    funding: unknown;
    growth: number;
    news: unknown;
    scoops: unknown;
  },
): Promise<string> {
  const r = await c.query<{ id: string }>(
    `insert into companies (zoominfo_company_id, name, domain, employees, revenue_range, last_funding, one_year_growth, news, scoops, enriched_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9, now()) returning id`,
    [
      v.zid,
      v.name,
      v.domain,
      v.employees,
      v.revenue,
      v.funding ? JSON.stringify(v.funding) : null,
      v.growth,
      JSON.stringify(v.news),
      JSON.stringify(v.scoops),
    ],
  );
  return r.rows[0].id;
}

async function insertCard(
  c: Client,
  v: {
    campaignId: string;
    companyId: string | null;
    companyName: string;
    website: string;
    jobTitle: string;
    linkedinJobId: string;
    contactName: string;
    contactTitle: string;
    contactEmail: string;
    rule: string;
    angle: string;
    facts: string[];
    signals: unknown[];
    subject: string;
    body: string;
    state: string;
  },
): Promise<string> {
  const job = await c.query<{ id: string }>(
    `insert into jobs (campaign_id, linkedin_job_id, title, company_name, company_website, location, posted_at, job_url, description)
     values ($1,$2,$3,$4,$5,'United States', now() - interval '4 days', $6, $7) returning id`,
    [
      v.campaignId,
      v.linkedinJobId,
      v.jobTitle,
      v.companyName,
      v.website,
      `https://www.linkedin.com/jobs/view/${v.linkedinJobId}`,
      `${v.companyName} is hiring a ${v.jobTitle}. Own growth across paid, outbound and lifecycle.`,
    ],
  );
  const match = await c.query<{ id: string }>(
    `insert into matches (campaign_id, job_id, company_id, user_id, contact_name, contact_title,
       contact_email, contact_linkedin_url, contact_rule, email_status, signals, angle, facts_used,
       draft_subject, draft_body, state)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'valid',$10,$11,$12,$13,$14,$15) returning id`,
    [
      v.campaignId,
      job.rows[0].id,
      v.companyId,
      USER_ID,
      v.contactName,
      v.contactTitle,
      v.contactEmail,
      `https://www.linkedin.com/in/${v.contactName.toLowerCase().replace(/\s+/g, "-")}`,
      v.rule,
      JSON.stringify(v.signals),
      v.angle,
      JSON.stringify(v.facts),
      v.subject,
      v.body,
      v.state,
    ],
  );
  return match.rows[0].id;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
