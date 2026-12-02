import { USE_MOCKS } from "@/lib/env";
import { eligibleAngles, pickAngle } from "@/lib/ai/angles";
import { checkEmail, CLOSING_QUESTIONS } from "@/lib/ai/checks";
import { CHECK_SYSTEM_PROMPT, WRITER_SYSTEM_PROMPT } from "@/lib/ai/prompt";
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
    default: {
      subject = `${role.toLowerCase()} at ${company.toLowerCase()}`;
      lead = `${c}, I'd love to talk about the ${role} role at ${company}.${winClause}${interest}`;
      if (win) facts.push("sender.wins[0]");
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

/** Real check: low-temp claim-support pass. Returns unsupported claims. */
async function realClaimCheck(out: WriterOutput, input: WriterInput): Promise<string[]> {
  const client = openaiClient();
  if (!client) return [];
  const res = await client.chat.completions.create({
    model: OPENAI_MODEL,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: CHECK_SYSTEM_PROMPT },
      { role: "user", content: JSON.stringify({ INPUT: input, EMAIL: out }) },
    ],
  });
  const parsed = JSON.parse(res.choices[0]?.message?.content ?? "{}");
  return (parsed.claims ?? [])
    .filter((c: { supported: boolean }) => !c.supported)
    .map((c: { claim: string }) => `unsupported claim: ${c.claim}`);
}

export type WriteResult =
  | { ok: true; output: WriterOutput }
  | { ok: false; reason: string };

/**
 * Full 3-step pipeline: pick angle, write, then check (code + claim support).
 * Regenerate once on failure; then fall back to "short"; else the card is not
 * shown.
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

  async function validate(out: WriterOutput): Promise<string[]> {
    const codeFails = checkEmail(out, input);
    if (codeFails.length) return codeFails;
    if (!USE_MOCKS) {
      const claimFails = await realClaimCheck(out, input);
      await logProviderCall({ userId, provider: "openai", endpoint: "chat/completions:check", costUsd: 0.0005 });
      return claimFails;
    }
    return [];
  }

  // First attempt.
  let out = await attempt();
  let fails = await validate(out);
  if (fails.length === 0) return { ok: true, output: out };

  // Regenerate once.
  out = await attempt();
  fails = await validate(out);
  if (fails.length === 0) return { ok: true, output: out };

  // Fallback to short and direct with stricter wording.
  out = await attempt("short");
  fails = await validate(out);
  if (fails.length === 0) return { ok: true, output: out };

  return { ok: false, reason: fails.join("; ") };
}
