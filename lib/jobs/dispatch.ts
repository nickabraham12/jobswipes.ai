import { QUEUE } from "@/lib/queue/names";
import type { InboundEmail } from "@/lib/providers/types";
import { runCampaignPull } from "@/lib/workflows/pull";
import { runSend } from "@/lib/workflows/send";
import { processInbound } from "@/lib/workflows/webhook";

/**
 * Jobs run inline (awaited) by default so the app works end-to-end with just
 * `npm run dev`. In production the worker runs pg-boss, and the web app sets
 * INLINE_JOBS=false to enqueue instead (the worker does the heavy lifting).
 */
const INLINE = process.env.INLINE_JOBS !== "false";

async function enqueue(queue: string, data: Record<string, unknown>) {
  const { getBoss } = await import("@/lib/queue/boss");
  const boss = await getBoss();
  await boss.send(queue, data);
}

export async function dispatchPull(campaignId: string): Promise<void> {
  if (INLINE) {
    await runCampaignPull(campaignId);
    return;
  }
  await enqueue(QUEUE.pull, { campaignId });
}

export async function dispatchSend(matchId: string): Promise<void> {
  if (INLINE) {
    await runSend(matchId);
    return;
  }
  await enqueue(QUEUE.send, { matchId });
}

export async function dispatchWebhook(event: InboundEmail): Promise<void> {
  if (INLINE) {
    await processInbound(event);
    return;
  }
  await enqueue(QUEUE.webhook, { event });
}
