import { USE_MOCKS } from "@/lib/env";
import { logProviderCall } from "@/lib/providers/log";
import { OPENAI_MODEL, openaiClient } from "@/lib/providers/openai";

export type ProfileReview = {
  fixes: Array<{ title: string; detail: string }>;
  highlights: string[];
};

/**
 * OpenAI reviews the combined LinkedIn / resume text and returns fixes +
 * highlights (highlights later feed the email writer).
 */
export async function reviewProfile(userId: string, text: string): Promise<ProfileReview> {
  if (USE_MOCKS || !text.trim()) {
    return {
      fixes: [
        { title: "Headline", detail: "Lead with your strongest measurable result, not your title." },
        { title: "About", detail: "Open with one sentence that names the outcome you drive." },
      ],
      highlights: [
        "grew pipeline 3x in 9 months at Acme",
        "scaled a team from 2 to 11",
        "cut CAC 40% across paid search",
      ],
    };
  }

  const client = openaiClient();
  if (!client) throw new Error("OpenAI not configured.");
  const res = await client.chat.completions.create({
    model: OPENAI_MODEL,
    temperature: 0.3,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          'Review this job seeker profile text. Return JSON {"fixes":[{"title":"","detail":""}],"highlights":["short brag lines with numbers"]}. Highlights must be concrete and taken from the text.',
      },
      { role: "user", content: text.slice(0, 12000) },
    ],
  });
  await logProviderCall({ userId, provider: "openai", endpoint: "chat/completions:review", costUsd: 0.001 });
  const parsed = JSON.parse(res.choices[0]?.message?.content ?? "{}");
  return { fixes: parsed.fixes ?? [], highlights: parsed.highlights ?? [] };
}
