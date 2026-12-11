/** Shared provider domain types. */

export type JobPost = {
  linkedinJobId: string;
  title: string;
  companyName: string;
  companyWebsite: string | null;
  companyLinkedinUrl: string | null;
  location: string | null;
  postedAt: string | null;
  jobUrl: string | null;
  description: string;
  hiringTeam: Array<{ name: string; title: string; profileUrl?: string }>;
  isExpired: boolean;
};

export type CompanyData = {
  zoominfoCompanyId: string;
  name: string;
  domain: string;
  employees: number | null;
  revenueRange: string | null;
  lastFunding: { round: string; date: string; amount: string | null } | null;
  oneYearGrowth: number | null;
  news: Array<{ headline: string; date: string }>;
  scoops: Array<{ type: string; date: string; line: string }>;
  orgChart: OrgNode[] | null;
};

export type OrgNode = {
  name: string;
  title: string;
  department: string | null;
  managementLevel: string | null;
  highlighted?: boolean;
};

export type ContactData = {
  zoominfoPersonId: string;
  name: string;
  title: string;
  email: string | null;
  linkedinUrl: string | null;
  department: string | null;
  managementLevel: string | null;
  pastEmployers: string[];
  school: string | null;
};

export type EmailVerification = "valid" | "invalid" | "catchall" | "unknown" | "disposable";

export type Signal = { type: string; date: string; line: string };

export type UnipileAuthLink = { url: string; state: string };

export type UnipileAttachment = { filename: string; contentType: string; content: Buffer };

export type UnipileSendInput = {
  accountId: string;
  to: { name: string; email: string };
  subject: string;
  html: string;
  plainText: string;
  replyToProviderId?: string;
  attachments?: UnipileAttachment[];
};

export type UnipileSendResult = { emailId: string; threadId: string };

export type InboundEmail = {
  eventId: string;
  type: "email.new" | "email.new.bounce" | "account.status.disconnected" | "account.status.running" | "account.remove";
  accountId: string;
  emailId?: string;
  threadId?: string;
  fromEmail?: string;
  fromName?: string;
  subject?: string;
  body?: string;
  headers?: Record<string, string>;
  folder?: string;
  sentByUser?: boolean;
};
