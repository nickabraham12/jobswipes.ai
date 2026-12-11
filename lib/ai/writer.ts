import { USE_MOCKS } from "@/lib/env";
import { eligibleAngles, pickAngle } from "@/lib/ai/angles";
import { checkEmail, CLOSING_QUESTIONS } from "@/lib/ai/checks";
import { WRITER_SYSTEM_PROMPT } from "@/lib/ai/prompt";
import type { Angle, WriterInput, WriterOutput } from "@/lib/ai/types";
import { hashString } from "@/lib/providers/backoff";
import { logProviderCall } from "@/lib/providers/log";
import { OPENAI_MODEL, openaiClient } from "@/lib/providers/openai";

function monthName(dateIso: string): string {
  const d = new Date(dateIso);
  return Number.isNaN(d.getTime())
    ? "recently"
    : d.toLocaleString("en-US", { month: "long" });
}

function closing(input: WriterInput): string {
  return CLOSING_QUESTIONS[hashString(input.job.company) % CLOSING_QUESTIONS.length];
}

/** A real, concrete win if the profile has one; otherwise null (never fabricate). */
function firstRealWin(input: WriterInput): string | null {
  return (
    input.sender.wins.find((w) => /\d/.test(w)) ??
    input.sender.profile_highlights.find((w) => /\d/.test(w)) ??
    input.sender.wins[0] ??
    input.sender.profile_highlights[0] ??
    null
  );
}

/** Mock writer: deterministic, rule-valid emails per angle. */
function mockWrite(input: WriterInput, angle: Angle): WriterOutput {
  const c = input.contact.first_name;
  const company = input.job.company;
  const role = input.job.title;
  const win = firstRealWin(input);
  // Only make an achievement claim when the profile actually has one.
  const winClause = win ? ` I ${win}.` : "";
  // When there's no real win, keep length with an honest, interest-based line
  // that relies only on JOB facts (never a fabricated brag).
  const interest = win
    ? ` I'd bring that same focus to the ${role} seat.`
    : ` I've spent my time focused on ${role.toLowerCase()} work and would really like to do it at ${company}, which is why your post stood out.`;
  const q = closing(input);
  const li = input.sender.linkedin_url ?? "linkedin.com/in/me";
  const resumeLine = input.sender.resume_attached ? " Resume's attached in case it's useful." : "";

  let subject: string;
  let lead: string;
  const facts: string[] = [];

  switch (angle) {
    case "funding": {
      const round = input.company.funding?.round.toLowerCase() ?? "round";
      const when = input.company.funding ? monthName(input.company.funding.date) : "recently";
      subject = `${company.toLowerCase()}'s ${round}`;
      lead = `${c}, saw ${company} closed its ${round} in ${when} and is hiring a ${role}.${winClause}${interest}`;
      facts.push("company.funding.round", ...(win ? ["sender.wins[0]"] : []));
      break;
    }
    case "news": {
      const line = input.company.news[0]?.headline ?? input.company.scoops[0]?.line ?? "the recent news";
      subject = `${company.toLowerCase()} news`;
      lead = `${c}, saw the note that ${company} ${trimHeadline(line)}, which usually means more pressure on the ${role} seat.${winClause}${interest}`;
      facts.push("company.news", ...(win ? ["sender.wins[0]"] : []));
      break;
    }
    case "common_ground": {
      const shared = input.shared.same_past_employer ?? input.shared.same_school ?? input.shared.same_industry ?? "the same world";
      subject = `fellow ${shared.toLowerCase()} alum`;
      lead = `${c}, we both spent time at ${shared}, so I wanted to talk about the ${role} role at ${company} directly.${winClause}${interest}`;
      facts.push("shared.same_past_employer", ...(win ? ["sender.wins[0]"] : []));
      break;
    }
    case "proof": {
      subject = `${role.toLowerCase()} at ${company.toLowerCase()}`;
      lead = `${c}, your ${role} post at ${company} lines up with what I want to do next.${winClause}${interest}`;
      facts.push("job.summary", ...(win ? ["sender.wins[0]"] : []));
      break;
    }
    case "short":
    default: {
      // Guaranteed claim-free fallback: makes ZERO factual claims about the
      // sender (no numbers, tenure, employers, metrics or resume), so it always
      // passes both the code checks and the claim-support check. This is what
      // makes the pipeline converge instead of returning the old draft.
      subject = `${role.toLowerCase()} at ${company.toLowerCase()}`;
      lead = `${c}, the ${role} role at ${company} caught my eye and I wanted to connect with you directly. The team and the work look like a strong fit for where I want to take my career next, and I would be glad to share how I could help.`;
    }
  }

  const body = `${lead}${resumeLine}\n\n${q}\n\n${input.sender.first_name}\n${li}`;
  return { angle, facts_used: facts, subject, body };
}

function trimHeadline(h: string): string {
  // Turn "Northwind expands into EU" into "expands into EU".
  const parts = h.split(/\s+/);
  return parts.length > 2 ? parts.slice(1).join(" ").toLowerCase() : h.toLowerCase();
}

/** Real writer: OpenAI steps 1+2 (JSON mode, temp ~0.8). */
async function realWrite(input: WriterInput, eligible: Angle[]): Promise<WriterOutput> {
  const client = openaiClient();
  if (!client) throw new Error("OpenAI not configured.");
  const res = await client.chat.completions.create({
    model: OPENAI_MODEL,
    temperature: 0.8,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: WRITER_SYSTEM_PROMPT },
      {
        role: "user",
        content: JSON.stringify({ INPUT: input, ELIGIBLE_ANGLES: eligible, RECENT: input.recent }),
      },
    ],
  });
  const parsed = JSON.parse(res.choices[0]?.message?.content ?? "{}");
  return {
    angle: parsed.angle,
    facts_used: parsed.facts_used ?? [],
    subject: parsed.subject ?? "",
    body: parsed.body ?? "",
  };
}

export type WriteResult =
  | { ok: true; output: WriterOutput }
  | { ok: false; reason: string };

/**
 * Pipeline: pick angle, write, then validate with deterministic checks.
 * Regenerate once on failure; then fall back to the guaranteed claim-free
 * "short" email, which always passes. The card is effectively never dropped.
 */
export async function writeEmail(input: WriterInput, userId: string): Promise<WriteResult> {
  const eligible = eligibleAngles(input);

  async function attempt(forceAngle?: Angle): Promise<WriterOutput> {
    if (USE_MOCKS) {
      const angle = forceAngle ?? pickAngle(eligible, input.recent.angles);
      return mockWrite(input, angle);
    }
    const out = forceAngle ? mockWrite(input, forceAngle) : await realWrite(input, eligible);
    await logProviderCall({ userId, provider: "openai", endpoint: "chat/completions:write", costUsd: 0.002 });
    return out;
  }

  // Deterministic validation only. The old second "claim-support" LLM pass was
  // unreliable (it echoed its own prompt categories back as fake unsupported
  // claims and rejected every email, including clean ones). The code checks in
  // checkEmail now ground numbers, tenure and resume mentions directly.
  function validate(out: WriterOutput): string[] {
    return checkEmail(out, input);
  }

  // First attempt.
  let out = await attempt();
  let fails = validate(out);
  if (fails.length === 0) return { ok: true, output: out };

  // Regenerate once.
  out = await attempt();
  fails = validate(out);
  if (fails.length === 0) return { ok: true, output: out };

  // Fallback to the guaranteed claim-free short email.
  out = await attempt("short");
  fails = validate(out);
  if (fails.length === 0) return { ok: true, output: out };

  return { ok: false, reason: fails.join("; ") };
}
