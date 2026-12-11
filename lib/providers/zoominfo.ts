import { USE_MOCKS } from "@/lib/env";
import { HttpError, hashString, withBackoff } from "@/lib/providers/backoff";
import { logProviderCall } from "@/lib/providers/log";
import type { CompanyData, ContactData, OrgNode, Signal } from "@/lib/providers/types";

export interface ZoomInfo {
  companyByDomain(userId: string, domain: string): Promise<CompanyData | null>;
  orgChart(userId: string, companyId: string, department: string): Promise<OrgNode[]>;
  searchContact(
    userId: string,
    companyId: string,
    opts: { name?: string; department?: string; managementLevel?: string },
  ): Promise<ContactData | null>;
  enrichContact(userId: string, personId: string): Promise<ContactData | null>;
  signals(userId: string, companyId: string): Promise<Signal[]>;
}

const LEVELS = ["C-Level", "VP", "Director", "Manager"];

function mockCompany(domain: string): CompanyData {
  const h = hashString(domain);
  const funded = h % 3 === 0;
  return {
    zoominfoCompanyId: `zi-${domain}`,
    name: domain.split(".")[0].replace(/^\w/, (m) => m.toUpperCase()),
    domain,
    employees: 50 + (h % 950),
    revenueRange: ["$5M-$10M", "$10M-$25M", "$25M-$50M", "$50M-$100M"][h % 4],
    lastFunding: funded
      ? { round: ["Seed", "Series A", "Series B"][h % 3], date: "2026-10-01", amount: null }
      : null,
    oneYearGrowth: ((h % 60) - 10) / 100,
    news: h % 2 === 0 ? [{ headline: `${domain.split(".")[0]} expands into EU`, date: "2026-11-10" }] : [],
    scoops: funded ? [{ type: "funding", date: "2026-10-01", line: "Closed a new round" }] : [],
    orgChart: null,
  };
}

class MockZoomInfo implements ZoomInfo {
  async companyByDomain(userId: string, domain: string): Promise<CompanyData | null> {
    await logProviderCall({ userId, provider: "zoominfo", endpoint: "companies/enrich", creditsUsed: 1 });
    return mockCompany(domain);
  }

  async orgChart(userId: string, companyId: string, department: string): Promise<OrgNode[]> {
    await logProviderCall({ userId, provider: "zoominfo", endpoint: "companies/org-chart/enrich", creditsUsed: 0 });
    const names = ["Dana Reyes", "Marcus Lee", "Priya Shah", "Jordan Pike", "Alex Kim"];
    return names.map((name, i) => ({
      name,
      title: `${LEVELS[i % LEVELS.length]} ${department}`,
      department,
      managementLevel: LEVELS[i % LEVELS.length],
    }));
  }

  async searchContact(
    userId: string,
    companyId: string,
    opts: { name?: string; department?: string; managementLevel?: string },
  ): Promise<ContactData | null> {
    await logProviderCall({ userId, provider: "zoominfo", endpoint: "contacts/search", creditsUsed: 0 });
    const name = opts.name ?? "Dana Reyes";
    return {
      zoominfoPersonId: `zi-person-${hashString(companyId + name)}`,
      name,
      title: `${opts.managementLevel ?? "VP"} ${opts.department ?? "Marketing"}`,
      email: null,
      linkedinUrl: null,
      department: opts.department ?? "Marketing",
      managementLevel: opts.managementLevel ?? "VP",
      pastEmployers: ["Brightline", "Acme"],
      school: "State University",
    };
  }

  async enrichContact(userId: string, personId: string): Promise<ContactData | null> {
    await logProviderCall({ userId, provider: "zoominfo", endpoint: "contacts/enrich", creditsUsed: 1 });
    const h = hashString(personId);
    const firsts = ["Dana", "Marcus", "Priya", "Jordan", "Alex", "Sam", "Riley", "Casey", "Noa", "Quinn"];
    const lasts = ["Reyes", "Lee", "Shah", "Pike", "Kim", "Ng", "Ortiz", "Haas", "Vance", "Bloom"];
    const first = firsts[h % firsts.length];
    const last = lasts[(h >> 3) % lasts.length];
    // Unique per contact so the "one send per contact" dedup never collides
    // within a pull and the verifier sees varied addresses.
    const email = `${first.toLowerCase()}.${last.toLowerCase()}${h % 97}@corp${h % 50}.example`;
    return {
      zoominfoPersonId: personId,
      name: `${first} ${last}`,
      title: "VP Marketing",
      email,
      linkedinUrl: `https://linkedin.com/in/${first.toLowerCase()}-${last.toLowerCase()}`,
      department: "Marketing",
      managementLevel: "VP",
      pastEmployers: ["Brightline", "Acme"],
      school: "State University",
    };
  }

  async signals(userId: string, companyId: string): Promise<Signal[]> {
    await logProviderCall({ userId, provider: "zoominfo", endpoint: "scoops+news", creditsUsed: 0 });
    const h = hashString(companyId);
    if (h % 2 === 0) return [{ type: "news", date: "2026-11-10", line: "expanded into the EU" }];
    return [];
  }
}

// --- Real client (contest window). GTM.ai OAuth client-credentials + data API.
// Token endpoint: POST https://api.zoominfo.com/gtm/oauth/v1/token (form-encoded,
// grant_type=client_credentials) -> { access_token, expires_in, token_type }.
let zoomTokenCache: { token: string; expiresAt: number } | null = null;

async function zoomToken(): Promise<string> {
  const id = process.env.ZOOMINFO_CLIENT_ID;
  const secret = process.env.ZOOMINFO_CLIENT_SECRET;
  if (!id || !secret) throw new Error("ZOOMINFO_CLIENT_ID / ZOOMINFO_CLIENT_SECRET not set.");
  if (zoomTokenCache && zoomTokenCache.expiresAt > Date.now() + 30_000) {
    return zoomTokenCache.token;
  }
  const res = await fetch("https://api.zoominfo.com/gtm/oauth/v1/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret }),
  });
  if (!res.ok) throw new HttpError(res.status, `zoominfo auth failed ${res.status}: ${await res.text()}`);
  const out = (await res.json()) as { access_token: string; expires_in?: number };
  zoomTokenCache = { token: out.access_token, expiresAt: Date.now() + (out.expires_in ?? 3600) * 1000 };
  return out.access_token;
}

// GTM.ai data API base + JSON:API media type. Request/response bodies are
// { data: { type, attributes } } and results come back as data[].{id,attributes}.
const ZI_BASE = "https://api.zoominfo.com/gtm";
const ZI_MEDIA = "application/vnd.api+json";

type ZiRecord = { id: string; attributes: any };

/** Map our internal management levels to ZoomInfo's search enum values. */
function mapManagementLevel(level?: string): string | undefined {
  if (!level) return undefined;
  const l = level.toLowerCase();
  if (/(c-?level|chief|^c[a-z]o$|ceo|cto|cfo|cmo|coo|cio)/.test(l)) return "C Level Exec";
  if (/(vp|vice president)/.test(l)) return "VP Level Exec";
  if (/director/.test(l)) return "Director";
  if (/board/.test(l)) return "Board Member";
  if (/(manager|head|lead)/.test(l)) return "Manager";
  return undefined;
}

/** Infer a coarse management level label from a job title (for org-chart use). */
function levelFromTitle(title = ""): string {
  const t = title.toLowerCase();
  if (/(chief|ceo|cto|cfo|cmo|coo|cio|c-level)/.test(t)) return "C-Level";
  if (/(vp|vice president)/.test(t)) return "VP";
  if (/director/.test(t)) return "Director";
  if (/(head|manager|lead)/.test(t)) return "Manager";
  return "";
}

class RealZoomInfo implements ZoomInfo {
  /** POST a JSON:API request to the GTM data API and return the data[] records. */
  private async call(
    userId: string,
    endpoint: string,
    path: string,
    type: string,
    attributes: Record<string, unknown>,
    credits = 0,
  ): Promise<ZiRecord[]> {
    const token = await zoomToken();
    const out = await withBackoff(async () => {
      const res = await fetch(`${ZI_BASE}${path}`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": ZI_MEDIA, accept: ZI_MEDIA },
        body: JSON.stringify({ data: { type, attributes } }),
      });
      if (!res.ok) throw new HttpError(res.status, `zoominfo ${endpoint} ${res.status}: ${await res.text()}`);
      return (await res.json()) as { data?: ZiRecord[] };
    });
    await logProviderCall({ userId, provider: "zoominfo", endpoint, creditsUsed: credits });
    return out.data ?? [];
  }

  async companyByDomain(userId: string, domain: string): Promise<CompanyData | null> {
    try {
      const rows = await this.call(
        userId,
        "companies/enrich",
        "/data/v1/companies/enrich",
        "CompanyEnrich",
        {
          matchCompanyInput: [{ companyWebsite: `https://${domain}` }],
          outputFields: [
            "id", "name", "website", "employeeCount", "revenue", "revenueRange",
            "primaryIndustry", "recentFundingAmount", "recentFundingDate", "employeeGrowth",
          ],
        },
        1,
      );
      const co = rows[0];
      if (!co) return null;
      const a = co.attributes ?? {};
      const growth = a.employeeGrowth?.oneYearGrowthRate;
      return {
        zoominfoCompanyId: String(co.id),
        name: a.name ?? domain,
        domain: (a.website ?? domain).replace(/^https?:\/\//, "").replace(/^www\./, ""),
        employees: a.employeeCount ?? null,
        revenueRange: a.revenueRange ?? null,
        lastFunding: a.recentFundingDate
          ? { round: "Funding", date: a.recentFundingDate, amount: a.recentFundingAmount != null ? String(a.recentFundingAmount) : null }
          : null,
        oneYearGrowth: growth != null ? Number(growth) / 100 : null,
        news: [],
        scoops: [],
        orgChart: null,
      };
    } catch (e) {
      console.error("zoominfo companyByDomain failed", e);
      return null;
    }
  }

  async orgChart(userId: string, companyId: string, department: string): Promise<OrgNode[]> {
    try {
      const rows = await this.call(userId, "contacts/search", "/data/v1/contacts/search", "ContactSearch", {
        companyId,
        department,
        managementLevel: "C Level Exec,VP Level Exec,Director",
      });
      return rows.slice(0, 10).map((p) => {
        const a = p.attributes ?? {};
        return {
          name: `${a.firstName ?? ""} ${a.lastName ?? ""}`.trim(),
          title: a.jobTitle ?? "",
          department,
          managementLevel: levelFromTitle(a.jobTitle),
        };
      });
    } catch (e) {
      console.error("zoominfo orgChart failed", e);
      return [];
    }
  }

  async searchContact(
    userId: string,
    companyId: string,
    opts: { name?: string; department?: string; managementLevel?: string },
  ): Promise<ContactData | null> {
    try {
      const attributes: Record<string, unknown> = { companyId };
      if (opts.name) {
        const parts = opts.name.trim().split(/\s+/);
        attributes.firstName = parts[0];
        if (parts.length > 1) attributes.lastName = parts.slice(1).join(" ");
      }
      if (opts.department) attributes.department = opts.department;
      const level = mapManagementLevel(opts.managementLevel);
      if (level) attributes.managementLevel = level;

      const rows = await this.call(userId, "contacts/search", "/data/v1/contacts/search", "ContactSearch", attributes);
      const p = rows[0];
      if (!p) return null;
      const a = p.attributes ?? {};
      return {
        zoominfoPersonId: String(p.id),
        name: `${a.firstName ?? ""} ${a.lastName ?? ""}`.trim(),
        title: a.jobTitle ?? "",
        email: null,
        linkedinUrl: null,
        department: opts.department ?? null,
        managementLevel: opts.managementLevel ?? (levelFromTitle(a.jobTitle) || null),
        pastEmployers: [],
        school: null,
      };
    } catch (e) {
      console.error("zoominfo searchContact failed", e);
      return null;
    }
  }

  async enrichContact(userId: string, personId: string): Promise<ContactData | null> {
    try {
      const rows = await this.call(
        userId,
        "contacts/enrich",
        "/data/v1/contacts/enrich",
        "ContactEnrich",
        {
          matchPersonInput: [{ personId: Number(personId) || personId }],
          outputFields: [
            "id", "firstName", "lastName", "email", "jobTitle", "managementLevel",
            "jobFunction", "education", "employmentHistory", "companyName", "companyId",
          ],
        },
        1,
      );
      const p = rows[0];
      if (!p) return null;
      const a = p.attributes ?? {};
      const level = Array.isArray(a.managementLevel) ? a.managementLevel[0] : a.managementLevel;
      const jobFn = Array.isArray(a.jobFunction) ? a.jobFunction[0] : a.jobFunction;
      return {
        zoominfoPersonId: String(p.id ?? personId),
        name: `${a.firstName ?? ""} ${a.lastName ?? ""}`.trim(),
        title: a.jobTitle ?? "",
        email: a.email ?? null,
        linkedinUrl: null,
        department: (jobFn?.name ?? jobFn ?? null) as string | null,
        managementLevel: level ?? null,
        pastEmployers: (a.employmentHistory ?? [])
          .map((e: any) => e.company?.companyName ?? e.companyName)
          .filter(Boolean),
        school: a.education?.[0]?.school ?? null,
      };
    } catch (e) {
      console.error("zoominfo enrichContact failed", e);
      return null;
    }
  }

  async signals(_userId: string, _companyId: string): Promise<Signal[]> {
    // News/scoops are a separate ZoomInfo product surface; funding + growth from
    // companyByDomain already drive the card. Left as a no-op for now.
    return [];
  }
}

export function zoomInfo(): ZoomInfo {
  return USE_MOCKS ? new MockZoomInfo() : new RealZoomInfo();
}
