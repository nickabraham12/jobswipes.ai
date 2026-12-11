import type { Angle, WriterInput } from "@/lib/ai/types";

/**
 * Code marks which angles are eligible from the data (the model only chooses
 * among eligible ones, avoiding the user's last 3).
 */
export function eligibleAngles(input: WriterInput): Angle[] {
  const out: Angle[] = [];

  // Funding: a round in the last 12 months.
  if (input.company.funding && monthsAgo(input.company.funding.date) <= 12) out.push("funding");

  // News or scoop in the last 90 days.
  const recentSignal =
    input.company.scoops.some((s) => daysAgo(s.date) <= 90) ||
    input.company.news.some((n) => daysAgo(n.date) <= 90);
  if (recentSignal) out.push("news");

  // Common ground: a shared employer / school / industry.
  if (input.shared.same_past_employer || input.shared.same_school || input.shared.same_industry)
    out.push("common_ground");

  // Proof first: a win that clearly matches a must-have (heuristic: any win
  // with a number, when the job has a summary).
  if (input.sender.wins.some((w) => /\d/.test(w)) && input.job.summary.length > 0) out.push("proof");

  // Short and direct is always eligible (fallback).
  out.push("short");

  return out;
}

export function pickAngle(eligible: Angle[], recentAngles: string[]): Angle {
  const avoid = new Set(recentAngles.slice(0, 3));
  const preferred = eligible.find((a) => !avoid.has(a));
  return preferred ?? eligible[eligible.length - 1] ?? "short";
}

function daysAgo(dateIso: string): number {
  const t = Date.parse(dateIso);
  if (Number.isNaN(t)) return Infinity;
  return (Date.now() - t) / 86_400_000;
}

function monthsAgo(dateIso: string): number {
  return daysAgo(dateIso) / 30.4;
}
