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

/** Count distinct links. A full URL (http/https) counts once even when it
 * contains "linkedin.com"; a bare "linkedin.com/..." (no scheme) counts once. */
function countLinks(body: string): number {
  const urls = body.match(/https?:\/\/\S+/gi) ?? [];
  const bare = body.match(/(?<![/@.\w])linkedin\.com\/\S+/gi) ?? [];
  return urls.length + bare.length;
}

/** True if the given text appears in any concrete sender fact. */
function factContains(input: WriterInput, text: string): boolean {
  const needle = text.toLowerCase().trim();
  const haystack = [...input.sender.wins, ...input.sender.profile_highlights]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

/**
 * Returns the first number in the body that is NOT backed by a real fact, or
 * null if every number is grounded. Numbers inside the signature URL are
 * ignored. Allowed numbers come from the sender's wins/highlights plus the
 * company/job facts the email may legitimately cite.
 */
function ungroundedNumber(body: string, input: WriterInput): string | null {
  const allowed = new Set<string>();
  const addFrom = (s: string | null | undefined) => {
    for (const n of String(s ?? "").match(/\d+/g) ?? []) allowed.add(n);
  };
  input.sender.wins.forEach(addFrom);
  input.sender.profile_highlights.forEach(addFrom);
  addFrom(input.company.employees?.toString());
  addFrom(input.job.posted_days_ago?.toString());
  if (input.company.one_year_growth != null)
    addFrom(Math.round(input.company.one_year_growth * 100).toString());

  // Drop URLs (and the bare linkedin handle) so the signature link's digits
  // don't count as claims.
  const scrubbed = body.replace(/https?:\/\/\S+/gi, " ").replace(/\b\S+\.(?:com|io|ai|co|app|net|org)\S*/gi, " ");
  for (const n of scrubbed.match(/\d+/g) ?? []) {
    if (!allowed.has(n)) return n;
  }
  return null;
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
  // Ceiling is 90 to match the writer prompt's 40-90 word target. Floor is 30
  // (not 40): a grounded email for a sparse profile is honestly short, and the
  // old higher floor only passed when the model padded with invented
  // achievements, which is exactly what we're trying to stop.
  if (wc < 30 || wc > 90) fails.push(`body is ${wc} words (need 30-90)`);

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

  // At most one link (the LinkedIn URL). Count whole URLs so that a single
  // "https://linkedin.com/in/me" is one link, not two (the old regex matched
  // "https://" and "linkedin.com" separately and false-flagged every email).
  const links = countLinks(body);
  if (links > 1) fails.push("more than one link");

  // Never claim the resume is attached unless it actually is.
  if (!input.sender.resume_attached && /\bresume\b|\bcv\b|\battached\b|\battaching\b/i.test(body))
    fails.push("mentions a resume/attachment but none is attached");

  // Never fabricate tenure. A "N years" claim must appear verbatim in a real
  // sender win or profile highlight.
  const yearsClaim = body.match(/\b\d+\+?\s*years?\b/i);
  if (yearsClaim && !factContains(input, yearsClaim[0]))
    fails.push(`claims "${yearsClaim[0].trim()}" of experience not found in your profile`);

  // Every number in the body must be grounded in a real fact (a sender win /
  // highlight, or a company/job fact). This deterministically blocks invented
  // metrics like "increased efficiency 30%" or "led teams of 20" when the
  // profile does not contain them. The signature URL is excluded.
  const ungrounded = ungroundedNumber(body, input);
  if (ungrounded) fails.push(`uses a number (${ungrounded}) not found in your profile`);

  if (input.recent.subjects.map((s) => s.toLowerCase()).includes(subject.toLowerCase()))
    fails.push("subject reuses a recent subject");

  const opening = body.split("\n")[0]?.toLowerCase() ?? "";
  if (input.recent.openings.map((o) => o.toLowerCase()).includes(opening))
    fails.push("opening reuses a recent opening");

  return fails;
}
