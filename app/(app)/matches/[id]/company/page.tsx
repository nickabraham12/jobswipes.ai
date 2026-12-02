"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import { api } from "@/lib/client/api";
import { Card, Spinner } from "@/components/ui";

/** Company deep-dive (mobile route; a side panel on desktop decks). */
export default function CompanyDeepDivePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [m, setM] = useState<any>(null);

  useEffect(() => {
    api<{ match: any }>(`/api/matches/${id}`).then((d) => setM(d.match)).catch(() => setM(false));
  }, [id]);

  if (m === null) return <Spinner label="Loading company" />;
  if (!m) return <p className="text-body">Not found.</p>;

  const org = (m.org_chart as { name: string; title: string }[] | null) ?? null;

  return (
    <div className="max-w-xl">
      <button onClick={() => router.back()} className="mb-4 text-sm text-body">
        ← Back
      </button>
      <div className="mb-4 flex items-center gap-2 text-purple">
        <Building2 size={22} />
        <h1 className="text-2xl">{m.company_name}</h1>
      </div>

      <Card className="mb-4">
        <dl className="space-y-2 text-sm">
          <Row label="Employees" value={m.employees ? String(m.employees) : "—"} />
          <Row label="Revenue" value={m.revenue_range ?? "—"} />
          <Row label="Funding" value={m.last_funding ? m.last_funding.round : "—"} />
          <Row label="1-yr growth" value={m.one_year_growth != null ? `${Math.round(m.one_year_growth * 100)}%` : "—"} />
        </dl>
        {m.job_url ? (
          <a href={m.job_url} target="_blank" rel="noreferrer" className="mt-3 block text-sm">
            View job post
          </a>
        ) : null}
      </Card>

      {m.news && m.news.length ? (
        <Card className="mb-4">
          <div className="label-mono mb-2">Signals</div>
          {m.news.map((n: { headline: string; date: string }) => (
            <p key={n.headline} className="text-sm text-body">
              {n.headline}
            </p>
          ))}
        </Card>
      ) : null}

      <Card>
        <div className="label-mono mb-2">Org chart</div>
        {org && org.length ? (
          <ul className="space-y-2">
            {org.map((p) => (
              <li
                key={p.name}
                className={`rounded-card px-3 py-2 text-sm ${p.name === m.contact_name ? "bg-lavender text-purple" : "bg-paper-2 text-body"}`}
              >
                <span className="font-semibold">{p.name}</span> · {p.title}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-body">
            <span className="font-semibold text-ink">{m.contact_name}</span> · {m.contact_title} (highlighted contact)
          </p>
        )}
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-body">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}
