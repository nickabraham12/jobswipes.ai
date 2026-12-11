import { many } from "@/lib/db/client";
import { getBoss } from "@/lib/queue/boss";
import { QUEUE, type PullJob, type SendJob, type WebhookJob, type ExportJob } from "@/lib/queue/names";
import type { InboundEmail } from "@/lib/providers/types";
import { runCampaignPull } from "@/lib/workflows/pull";
import { runSend } from "@/lib/workflows/send";
import { processInbound } from "@/lib/workflows/webhook";

/**
 * The background worker. Runs the four backend workflows off a pg-boss queue
 * (no public traffic). The web app enqueues jobs when INLINE_JOBS=false; in dev
 * the web app runs them inline and this process is optional.
 *
 *   npm run worker
 */
async function main() {
  const boss = await getBoss();

  for (const q of Object.values(QUEUE)) {
    await boss.createQueue(q);
  }

  // Workflow 2: campaign pull + enrichment.
  await boss.work<PullJob>(QUEUE.pull, async ([job]) => {
    const { ready } = await runCampaignPull(job.data.campaignId);
    console.log(`[pull] campaign ${job.data.campaignId}: ${ready} ready`);
  });

  // Workflow 3b: paced send. (Spacing / sending-hours pacing is enforced here in
  // production; the shell delivers immediately via the mock Unipile client.)
  await boss.work<SendJob>(QUEUE.send, async ([job]) => {
    const res = await runSend(job.data.matchId);
    console.log(`[send] match ${job.data.matchId}: ${res.sent ? "sent" : `failed (${res.reason})`}`);
  });

  // Workflow 3c: inbound webhook processing.
  await boss.work<WebhookJob>(QUEUE.webhook, async ([job]) => {
    await processInbound(job.data.event as InboundEmail);
  });

  // Workflow 4: data export (stubbed payload builder).
  await boss.work<ExportJob>(QUEUE.export, async ([job]) => {
    console.log(`[export] building export for ${job.data.userId}`);
  });

  // 7-day re-pull scheduler: every minute, enqueue campaigns whose next pull is
  // due. We *atomically claim* due campaigns by pushing next_pull_at forward as
  // we select them, so a long-running or failing pull can't be re-enqueued every
  // minute (runaway third-party API spend). A successful runCampaignPull resets
  // next_pull_at to +7 days; a failed one simply retries after this 15-min lock.
  // singletonKey=campaignId also dedupes any concurrent enqueue of the same job.
  setInterval(async () => {
    try {
      const due = await many<{ id: string }>(
        `update campaigns set next_pull_at = now() + interval '15 minutes'
         where status = 'active' and next_pull_at is not null and next_pull_at <= now()
         returning id`,
      );
      for (const c of due) {
        await boss.send(QUEUE.pull, { campaignId: c.id }, { singletonKey: c.id });
      }
    } catch (err) {
      console.error("[scheduler] scan failed", err);
    }
  }, 60_000);

  console.log("worker started: pull, send, webhook, export queues + 7-day scheduler");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
