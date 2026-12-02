import { USE_MOCKS } from "@/lib/env";
import { logProviderCall } from "@/lib/providers/log";
import { OPENAI_MODEL, openaiClient } from "@/lib/providers/openai";

export type SuggestKind = "times" | "booking" | "team";

const MOCK: Record<SuggestKind, string> = {
  times:
    "Happy to talk. I'm open Tuesday or Wednesday afternoon, or later in the week if that's easier. What works on your end?",
  booking:
    "Here's my calendar so you can grab whatever slot is easiest: cal.com/me. I'll keep it to 20 minutes.",
  team:
    "Before we talk, anything specific the team is wrestling with on growth right now? I'd like to come in with a concrete idea or two.",
};

/**
 * AI reply chips: draft a reply into the composer. They never send on their
 * own. Given the thread and a chip kind, return a draft.
 */
export async function suggestReply(
  userId: string,
  kind: SuggestKind,
  thread: Array<{ direction: string; body: string }>,
): Promise<string> {
  if (USE_MOCKS) return MOCK[kind];

  const client = openaiClient();
  if (!client) return MOCK[kind];
  const res = await client.chat.completions.create({
    model: OPENAI_MODEL,
    temperature: 0.6,
    messages: [
      {
        role: "system",
        content: `Draft a short, warm reply for a job seeker. Intent: ${kind}. Plain text, no greeting line, no sign-off, 2-3 sentences, no em dashes or exclamation marks.`,
      },
      { role: "user", content: thread.map((m) => `${m.direction === "out" ? "Me" : "Them"}: ${m.body}`).join("\n\n") },
    ],
  });
  await logProviderCall({ userId, provider: "openai", endpoint: "chat/completions:suggest", costUsd: 0.0005 });
  return res.choices[0]?.message?.content ?? MOCK[kind];
}
