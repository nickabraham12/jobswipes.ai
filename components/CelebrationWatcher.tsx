"use client";

import { useEffect, useState } from "react";
import { PartyPopper } from "lucide-react";
import { api } from "@/lib/client/api";
import { PillButton, PillLink } from "@/components/ui";

type Celebration = { id: string; contact_name: string; company_name: string };

/**
 * "They replied!" - a full-screen celebration shown on next app open when a new
 * real reply lands. Never for OOO or bounce. Shows one at a time.
 */
export function CelebrationWatcher() {
  const [queue, setQueue] = useState<Celebration[]>([]);

  useEffect(() => {
    let cancelled = false;
    api<{ celebrations: Celebration[] }>("/api/me/celebrations")
      .then((d) => {
        if (!cancelled) setQueue(d.celebrations);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (queue.length === 0) return null;
  const current = queue[0];
  const dismiss = () => setQueue((q) => q.slice(1));

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-purple-deep px-6 text-center text-white">
      <PartyPopper size={56} className="mb-6 text-orchid" />
      <div className="label-mono mb-2 text-lavender">They replied!</div>
      <h1 className="mb-3 max-w-md text-3xl text-white">
        {current.contact_name} at {current.company_name} wrote back
      </h1>
      <p className="mb-8 max-w-sm text-lavender">A real reply just landed in your inbox.</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <PillLink href={`/inbox`} variant="secondary">
          Reply now
        </PillLink>
        <PillButton variant="ghost" onClick={dismiss} className="text-white">
          Keep swiping
        </PillButton>
      </div>
    </div>
  );
}
