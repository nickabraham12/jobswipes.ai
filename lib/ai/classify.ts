import { USE_MOCKS } from "@/lib/env";
import { logProviderCall } from "@/lib/providers/log";
import { OPENAI_MODEL, openaiClient } from "@/lib/providers/openai";

export type ReplyClass = "reply" | "out_of_office" | "auto_other";

/**
 * Out-of-office classifier. Rules first (headers + subject prefixes), then a
 * short model call. Low confidence counts as a real reply.
 */
export async function classifyReply(
  userId: string,
  email: { subject?: string; body?: string; headers?: Record<string, string> },
): Promise<ReplyClass> {
  const headers = email.headers ?? {};
  const h = (k: string) => headers[k] ?? headers[k.toLowerCase()] ?? "";
  if (
    /auto-replied/i.test(h("Auto-Submitted")) ||
    h("X-Autoreply") ||
    /auto_reply/i.test(h("Precedence"))
  ) {
    return "out_of_office";
  }
  const subject = (email.subject ?? "").trim().toLowerCase();
  if (/^(automatic reply|out of office|auto-reply)/.test(subject)) return "out_of_office";

  if (USE_MOCKS) {
    const body = (email.body ?? "").toLowerCase();
    if (/out of (the )?office|on vacation|away until|annual leave/.test(body)) return "out_of_office";
    if (/do not reply|no-reply|unsubscribe/.test(body)) return "auto_other";
    return "reply";
  }

  const client = openaiClient();
  if (!client) return "reply";
  const res = await client.chat.completions.create({
    model: OPENAI_MODEL,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          'Label the email body as one of reply, out_of_office, auto_other. Return JSON {"label":"...","confidence":0-1}. Low confidence should be treated as reply by the caller.',
      },
      { role: "user", content: email.body ?? "" },
    ],
  });
  await logProviderCall({ userId, provider: "openai", endpoint: "chat/completions:classify", costUsd: 0.0003 });
  const parsed = JSON.parse(res.choices[0]?.message?.content ?? "{}");
  if (parsed.confidence != null && parsed.confidence < 0.5) return "reply";
  const label = parsed.label as ReplyClass;
  return label === "out_of_office" || label === "auto_other" ? label : "reply";
}
