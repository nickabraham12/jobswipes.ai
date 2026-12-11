import { USE_MOCKS } from "@/lib/env";
import { HttpError, hashString, withBackoff } from "@/lib/providers/backoff";
import { logProviderCall } from "@/lib/providers/log";
import type { JobPost } from "@/lib/providers/types";

export type JobPullInput = {
  userId: string;
  keywords: string;
  location: string | null;
  postedWindow: "24h" | "7d" | "30d";
  maxItems: number;
};

/**
 * Fronts the job source so it can switch from LinkedIn (via Apify) to public
 * ATS boards without touching the rest (scope risk mitigation).
 */
export interface JobSource {
  pullJobs(input: JobPullInput): Promise<JobPost[]>;
}

const SAMPLE_COMPANIES = [
  { name: "Northwind", domain: "northwind.com" },
  { name: "Brightline", domain: "brightline.io" },
  { name: "CloudPeak", domain: "cloudpeak.ai" },
  { name: "Meridian", domain: "meridian.co" },
  { name: "Harbor Analytics", domain: "harboranalytics.com" },
  { name: "Lumen Labs", domain: "lumenlabs.com" },
  { name: "Fernweh", domain: "fernweh.app" },
  { name: "Tidewater", domain: "tidewater.com" },
];

class MockApify implements JobSource {
  async pullJobs(input: JobPullInput): Promise<JobPost[]> {
    const n = 4 + (hashString(input.keywords + input.location) % 3); // 4-6 jobs
    const jobs: JobPost[] = [];
    for (let i = 0; i < n; i++) {
      const company = SAMPLE_COMPANIES[(hashString(input.keywords) + i) % SAMPLE_COMPANIES.length];
      const id = `mock-${company.domain}-${hashString(input.keywords + i)}`;
      jobs.push({
        linkedinJobId: id,
        title: input.keywords,
        companyName: company.name,
        companyWebsite: company.domain,
        companyLinkedinUrl: `https://www.linkedin.com/company/${company.name.toLowerCase().replace(/\s+/g, "-")}`,
        location: input.location ?? "United States",
        postedAt: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
        jobUrl: `https://www.linkedin.com/jobs/view/${id}`,
        description: `${company.name} is hiring a ${input.keywords}. Own growth across paid, outbound, and lifecycle. Must-haves: 5+ years, pipeline ownership, team leadership.`,
        hiringTeam:
          i % 2 === 0
            ? [{ name: "Dana Reyes", title: "VP Marketing", profileUrl: "https://linkedin.com/in/dana-reyes" }]
            : [],
        isExpired: false,
      });
    }
    await logProviderCall({
      userId: input.userId,
      provider: "apify",
      endpoint: "linkedin-search-results-scraper",
      costUsd: (jobs.length / 1000) * 0.69,
    });
    return jobs;
  }
}

class RealApify implements JobSource {
  async pullJobs(input: JobPullInput): Promise<JobPost[]> {
    const token = process.env.APIFY_TOKEN;
    if (!token) throw new Error("APIFY_TOKEN is not set.");
    const timeRange =
      input.postedWindow === "24h" ? "r86400" : input.postedWindow === "30d" ? "r2592000" : "r604800";

    const keywords = input.keywords.trim();
    const location = input.location?.trim() || "United States";

    const body = {
      keywords: [keywords],
      location,
      timeRange,
      // No titleMustInclude: requiring every keyword word to appear in the title
      // dropped most matches (e.g. "SDR" vs "Sales Development Representative").
      // The keyword search already scopes results; let it breathe.
      excludeRecruitingAgencies: true,
      scrapeCompanyDetails: true,
      // Include every posting in the window, not just ones Apify flags as "new",
      // so campaigns surface the full set of possible leads.
      onlyNewJobs: false,
      maxItems: input.maxItems,
    };

    const rows = await withBackoff(async () => {
      // Pass the token as a Bearer header rather than a query string so it never
      // lands in access logs / referrers.
      const res = await fetch(
        `https://api.apify.com/v2/acts/memo23~apify-linkedin-search-results-scraper/run-sync-get-dataset-items`,
        {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) throw new HttpError(res.status, `apify ${res.status}`);
      return (await res.json()) as any[];
    });

    await logProviderCall({
      userId: input.userId,
      provider: "apify",
      endpoint: "linkedin-search-results-scraper",
      costUsd: (rows.length / 1000) * 0.69,
    });

    return rows
      .filter((r) => r?.dynamicFilterMatch !== false && !r?.isExpired)
      .map((r) => ({
        linkedinJobId: String(r.id),
        title: r.title,
        companyName: r.company,
        companyWebsite: r.companyWebsite ?? null,
        companyLinkedinUrl: r.companyLinkedinUrl ?? null,
        location: r.location ?? null,
        postedAt: r.postedAt ?? null,
        jobUrl: r.jobUrl ?? null,
        description: r.description ?? "",
        hiringTeam: Array.isArray(r.hiringTeam)
          ? r.hiringTeam
          : r.jobPosterName
            ? [{ name: r.jobPosterName, title: r.jobPosterTitle, profileUrl: r.jobPosterProfileUrl }]
            : [],
        isExpired: Boolean(r.isExpired),
      }));
  }
}

export function jobSource(): JobSource {
  return USE_MOCKS ? new MockApify() : new RealApify();
}
