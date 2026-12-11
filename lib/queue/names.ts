/** pg-boss queue names shared by the dispatcher and the worker. */
export const QUEUE = {
  pull: "campaign.pull",
  send: "match.send",
  webhook: "unipile.webhook",
  export: "account.export",
} as const;

export type PullJob = { campaignId: string };
export type SendJob = { matchId: string };
export type WebhookJob = { event: unknown };
export type ExportJob = { userId: string };
