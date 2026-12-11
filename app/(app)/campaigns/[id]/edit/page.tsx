"use client";

import { use, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { CampaignForm, type CampaignValues } from "@/components/CampaignForm";
import { PageLoader } from "@/components/ui";

export default function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [initial, setInitial] = useState<Partial<CampaignValues> | null>(null);

  useEffect(() => {
    api<{ campaign: any }>(`/api/campaigns/${id}`)
      .then((d) =>
        setInitial({
          role: d.campaign.role,
          location: d.campaign.location ?? "",
          industry: d.campaign.industry ?? "",
          posted_window: d.campaign.posted_window,
          company_sizes: d.campaign.company_sizes ?? [],
          require_recent_funding: d.campaign.require_recent_funding,
          require_headcount_growth: d.campaign.require_headcount_growth,
        }),
      )
      .catch(() => setInitial({}));
  }, [id]);

  if (!initial) return <PageLoader label="Loading campaign" />;
  return <CampaignForm initial={initial} campaignId={id} />;
}
