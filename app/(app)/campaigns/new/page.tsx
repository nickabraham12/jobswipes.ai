"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CampaignForm } from "@/components/CampaignForm";

function NewInner() {
  const params = useSearchParams();
  const role = params.get("role") ?? "";
  return <CampaignForm initial={{ role }} />;
}

export default function NewCampaignPage() {
  return (
    <Suspense>
      <NewInner />
    </Suspense>
  );
}
