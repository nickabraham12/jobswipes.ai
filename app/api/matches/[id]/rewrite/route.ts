import { writeEmail } from "@/lib/ai/writer";
import type { WriterInput } from "@/lib/ai/types";
import { one, exec } from "@/lib/db/client";
import { json, error, withUser } from "@/lib/http";

/** AI rewrite of the current draft (re-runs the writer for this card). */
export const POST = withUser(async (user, _req, ctx) => {
  const { id } = await ctx.params;
  const m = await one<any>(
    `select m.*, j.title as job_title, j.company_name, j.location as job_location, j.posted_at, j.description as job_description,
            co.employees, co.one_year_growth, co.last_funding, co.news, co.scoops
     from matches m join jobs j on j.id = m.job_id
     left join companies co on co.id = m.company_id
     where m.id = $1 and m.user_id = $2`,
    [id, user.id],
  );
  if (!m) return error(404, "not found");

  const profile = await one<any>(`select * from profiles where user_id = $1`, [user.id]);
  const dbUser = await one<{ name: string | null }>(`select name from users where id = $1`, [user.id]);
  const firstName = (dbUser?.name ?? "there").split(/\s+/)[0];

  const input: WriterInput = {
    sender: {
      first_name: firstName,
      target_roles: profile?.default_roles ?? [],
      wins: profile?.wins ?? [],
      profile_highlights: profile?.profile_review?.highlights ?? [],
      tone: profile?.tone ?? "warm",
      linkedin_url: profile?.linkedin_url ?? null,
      resume_attached: profile?.attach_resume ?? false,
    },
    sender_history: { past_employers: [], schools: [], industries: [] },
    job: {
      title: m.job_title,
      company: m.company_name,
      location: m.job_location,
      posted_days_ago: m.posted_at ? Math.round((Date.now() - Date.parse(m.posted_at)) / 86400000) : 0,
      summary: m.job_description
        ? String(m.job_description).replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 3)
        : [],
    },
    contact: {
      first_name: (m.contact_name ?? "there").split(/\s+/)[0],
      title: m.contact_title,
      contact_rule: m.contact_rule,
      past_employers: [],
      school: null,
    },
    company: {
      employees: m.employees,
      one_year_growth: m.one_year_growth,
      funding: m.last_funding ? { round: m.last_funding.round, date: m.last_funding.date } : null,
      scoops: m.scoops ?? [],
      news: m.news ?? [],
    },
    shared: { same_past_employer: null, same_school: null, same_industry: null },
    recent: { angles: [], subjects: [], openings: [] },
  };

  const result = await writeEmail(input, user.id);
  if (!result.ok) return error(422, `could not rewrite: ${result.reason}`);

  await exec(
    `update matches set draft_subject = $2, draft_body = $3, angle = $4, facts_used = $5 where id = $1`,
    [id, result.output.subject, result.output.body, result.output.angle, JSON.stringify(result.output.facts_used)],
  );
  return json({ subject: result.output.subject, body: result.output.body, angle: result.output.angle });
});
