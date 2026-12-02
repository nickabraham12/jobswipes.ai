import type { WriterInput, WriterOutput } from "@/lib/ai/types";

export const BANNED_WORDS = [
  "leverage",
  "streamline",
  "unlock",
  "move the needle",
  "passionate",
  "synergy",
  "rockstar",
  "free",
  "guaranteed",
  "act now",
  "urgent",
  "limited time",
  "click here",
  "i hope",
  "reaching out",
  "came across",
];

export const CLOSING_QUESTIONS = [
  "Worth a quick chat?",
  "Would that be useful for the team?",
  "Is this role still open?",
];

function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Step 3, code checks. Returns the list of failures (empty = pass).
 * 45-80 words; lowercase subject; contains contact first name + company; no
 * template markers; no banned words or em dashes; at most one link; subject and
 * opening not in recent.
 */
export function checkEmail(out: WriterOutput, input: WriterInput): string[] {
  const fails: string[] = [];
  const body = out.body ?? "";
  const subject = out.subject ?? "";

  const wc = wordCount(body);
  if (wc < 45 || wc > 80) fails.push(`body is ${wc} words (need 45-80)`);

  if (subject !== subject.toLowerCase()) fails.push("subject is not all lowercase");

  if (!body.toLowerCase().includes(input.contact.first_name.toLowerCase()))
    fails.push("body does not contain the contact's first name");

  if (!body.toLowerCase().includes(input.job.company.toLowerCase()) && !subject.toLowerCase().includes(input.job.company.toLowerCase()))
    fails.push("neither subject nor body mentions the company");

  if (/\{\{|\[|\]/.test(body) || /\{\{|\[|\]/.test(subject)) fails.push("contains template markers { [ ]");

  if (body.includes("—") || subject.includes("—")) fails.push("contains an em dash");
  if (body.includes("!")) fails.push("contains an exclamation mark");

  const lower = `${subject} ${body}`.toLowerCase();
  for (const w of BANNED_WORDS) {
    if (lower.includes(w)) fails.push(`uses banned phrase "${w}"`);
  }

  // At most one link (the LinkedIn URL).
  const links = (body.match(/https?:\/\/|linkedin\.com/gi) ?? []).length;
  if (links > 1) fails.push("more than one link");

  if (input.recent.subjects.map((s) => s.toLowerCase()).includes(subject.toLowerCase()))
    fails.push("subject reuses a recent subject");

  const opening = body.split("\n")[0]?.toLowerCase() ?? "";
  if (input.recent.openings.map((o) => o.toLowerCase()).includes(opening))
    fails.push("opening reuses a recent opening");

  return fails;
}
