/**
 * Drizzle models for `drizzle-kit studio` / introspection only. The authoritative
 * schema is the hand-written SQL in db/schema-*.sql (which carries partial
 * indexes and constraints that do not round-trip through the models). Keep these
 * in rough sync with the SQL.
 */
import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey(),
  defaultRoles: jsonb("default_roles").notNull().default([]),
  wins: jsonb("wins").notNull().default([]),
  tone: text("tone").notNull().default("warm"),
  linkedinUrl: text("linkedin_url"),
  resumePath: text("resume_path"),
  linkedinPdfPath: text("linkedin_pdf_path"),
  profileReview: jsonb("profile_review"),
  onboardingStep: text("onboarding_step").notNull().default("email"),
  dailySendLimit: integer("daily_send_limit").notNull().default(25),
  sendingHours: jsonb("sending_hours").notNull(),
  attachResume: boolean("attach_resume").notNull().default(true),
  notifyOnReply: boolean("notify_on_reply").notNull().default(true),
  weeklyDigest: boolean("weekly_digest").notNull().default(true),
});

export const emailAccounts = pgTable("email_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  unipileAccountId: text("unipile_account_id"),
  provider: text("provider"),
  email: text("email"),
  status: text("status").notNull().default("disconnected"),
  connectedAt: timestamp("connected_at", { withTimezone: true }),
});

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  role: text("role").notNull(),
  location: text("location"),
  industry: text("industry"),
  postedWindow: text("posted_window").notNull().default("7d"),
  companySizes: jsonb("company_sizes").notNull().default([]),
  requireRecentFunding: boolean("require_recent_funding").notNull().default(false),
  requireHeadcountGrowth: boolean("require_headcount_growth").notNull().default(false),
  status: text("status").notNull().default("active"),
  lastPulledAt: timestamp("last_pulled_at", { withTimezone: true }),
  nextPullAt: timestamp("next_pull_at", { withTimezone: true }),
});

export const jobs = pgTable("jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id").notNull(),
  linkedinJobId: text("linkedin_job_id").notNull(),
  title: text("title").notNull(),
  companyName: text("company_name"),
  companyWebsite: text("company_website"),
  location: text("location"),
  postedAt: timestamp("posted_at", { withTimezone: true }),
  jobUrl: text("job_url"),
  description: text("description"),
  hiringTeam: jsonb("hiring_team"),
  raw: jsonb("raw"),
});

export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().defaultRandom(),
  zoominfoCompanyId: text("zoominfo_company_id"),
  name: text("name"),
  domain: text("domain").unique(),
  employees: integer("employees"),
  revenueRange: text("revenue_range"),
  lastFunding: jsonb("last_funding"),
  oneYearGrowth: numeric("one_year_growth"),
  news: jsonb("news"),
  scoops: jsonb("scoops"),
  orgChart: jsonb("org_chart"),
  enrichedAt: timestamp("enriched_at", { withTimezone: true }),
});

export const matches = pgTable("matches", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id").notNull(),
  jobId: uuid("job_id").notNull(),
  companyId: uuid("company_id"),
  userId: text("user_id").notNull(),
  contactName: text("contact_name"),
  contactTitle: text("contact_title"),
  contactEmail: text("contact_email"),
  contactLinkedinUrl: text("contact_linkedin_url"),
  contactRule: text("contact_rule"),
  emailStatus: text("email_status"),
  signals: jsonb("signals"),
  angle: text("angle"),
  factsUsed: jsonb("facts_used"),
  draftSubject: text("draft_subject"),
  draftBody: text("draft_body"),
  state: text("state").notNull().default("building"),
});

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  matchId: uuid("match_id").notNull(),
  userId: text("user_id").notNull(),
  direction: text("direction").notNull(),
  unipileEmailId: text("unipile_email_id"),
  threadId: text("thread_id"),
  subject: text("subject"),
  body: text("body"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  receivedAt: timestamp("received_at", { withTimezone: true }),
  classification: text("classification"),
});

export const conversations = pgTable("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  matchId: uuid("match_id").notNull(),
  userId: text("user_id").notNull(),
  status: text("status").notNull().default("sent"),
  unread: boolean("unread").notNull().default(false),
  celebrated: boolean("celebrated").notNull().default(false),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
});

export const providerCalls = pgTable("provider_calls", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id"),
  provider: text("provider").notNull(),
  endpoint: text("endpoint").notNull(),
  creditsUsed: numeric("credits_used").notNull().default("0"),
  costUsd: numeric("cost_usd").notNull().default("0"),
  status: text("status").notNull().default("ok"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
