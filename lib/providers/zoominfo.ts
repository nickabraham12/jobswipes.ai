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

class RealZoomInfo implements ZoomInfo {
  private async call<T>(userId: string, endpoint: string, path: string, body: unknown, credits = 0): Promise<T> {
    const jwt = await zoomToken();
    const out = await withBackoff(async () => {
      const res = await fetch(`https://api.zoominfo.com${path}`, {
        method: "POST",
        headers: { authorization: `Bearer ${jwt}`, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new HttpError(res.status, `zoominfo ${endpoint} ${res.status}`);
      return (await res.json()) as T;
    });
    await logProviderCall({ userId, provider: "zoominfo", endpoint, creditsUsed: credits });
    return out;
  }

  async companyByDomain(userId: string, domain: string): Promise<CompanyData | null> {
    // Real impl: companies/search (free) then companies/enrich (1 credit).
    // Mapping left minimal here; wired fully during the contest window.
    const data = await this.call<any>(userId, "companies/enrich", "/data/v1/companies/enrich", { companyDomain: domain }, 1);
    const co = data?.data?.[0];
    if (!co) return null;
    return {
      zoominfoCompanyId: String(co.id),
      name: co.name,
      domain,
      employees: co.employeeCount ?? null,
      revenueRange: co.revenueRange ?? null,
      lastFunding: co.lastFundingRound
        ? { round: co.lastFundingRound, date: co.lastFundingDate, amount: co.lastFundingAmount ?? null }
        : null,
      oneYearGrowth: co.employeeGrowth?.oneYear ?? null,
      news: [],
      scoops: [],
      orgChart: null,
    };
  }

  async orgChart(userId: string, companyId: string, department: string): Promise<OrgNode[]> {
    const data = await this.call<any>(userId, "companies/org-chart/enrich", "/data/v1/companies/org-chart/enrich", { companyId, department });
    return (data?.data ?? []).map((p: any) => ({
      name: p.name,
      title: p.jobTitle,
      department: p.department ?? null,
      managementLevel: p.managementLevel ?? null,
    }));
  }

  async searchContact(userId: string, companyId: string, opts: { name?: string; department?: string; managementLevel?: string }): Promise<ContactData | null> {
    const data = await this.call<any>(userId, "contacts/search", "/data/v1/contacts/search", {
      companyId,
      fullName: opts.name,
      department: opts.department,
      managementLevel: opts.managementLevel,
      requiredFields: ["email"],
    });
    const p = data?.data?.[0];
    if (!p) return null;
    return {
      zoominfoPersonId: String(p.id),
      name: p.name,
      title: p.jobTitle,
      email: null,
      linkedinUrl: null,
      department: p.department ?? null,
      managementLevel: p.managementLevel ?? null,
      pastEmployers: [],
      school: null,
    };
  }

  async enrichContact(userId: string, personId: string): Promise<ContactData | null> {
    const data = await this.call<any>(userId, "contacts/enrich", "/data/v1/contacts/enrich", { personId }, 1);
    const p = data?.data?.[0];
    if (!p) return null;
    return {
      zoominfoPersonId: personId,
      name: p.name,
      title: p.jobTitle,
      email: p.email ?? null,
      linkedinUrl: p.linkedInUrl ?? null,
      department: p.department ?? null,
      managementLevel: p.managementLevel ?? null,
      pastEmployers: p.employmentHistory?.map((e: any) => e.company) ?? [],
      school: p.education?.[0]?.school ?? null,
    };
  }

  async signals(userId: string, companyId: string): Promise<Signal[]> {
    const scoops = await this.call<any>(userId, "scoops/enrich", "/data/v1/scoops/enrich", { companyId });
    return (scoops?.data ?? []).slice(0, 2).map((s: any) => ({ type: s.type, date: s.date, line: s.description }));
  }
}

export function zoomInfo(): ZoomInfo {
  return USE_MOCKS ? new MockZoomInfo() : new RealZoomInfo();
}
