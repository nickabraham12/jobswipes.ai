"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { PillButton, PillLink } from "@/components/ui";

type Celebration = {
  id: string;
  contact_name: string;
  contact_title: string | null;
  company_name: string;
  job_title: string | null;
  snippet: string | null;
};

const DOTS = [
  { left: "10%", top: "9%", size: 10, color: "#C2F4DB" },
  { left: "29%", top: "5%", size: 7, color: "#F7EAD5" },
  { left: "76%", top: "6%", size: 9, color: "#F7EAD5" },
  { left: "86%", top: "13%", size: 12, color: "#BA62B9" },
  { left: "18%", top: "24%", size: 8, color: "#BA62B9" },
  { left: "88%", top: "30%", size: 8, color: "#C2F4DB" },
];

/**
 * M13 · "They replied!" Full-screen purple-deep celebration shown on next
 * app open when a new real reply lands. Never for OOO or bounce. One at a time.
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
  const c = queue[0];
  const first = c.contact_name.split(" ")[0];
  const dismiss = () => setQueue((q) => q.slice(1));
  const snippet = c.snippet ? c.snippet.replace(/\s+/g, " ").trim().slice(0, 160) : null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-purple-deep px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-16 text-white">
      {DOTS.map((d, i) => (
        <span key={i} className="confetti-dot" style={{ left: d.left, top: d.top, width: d.size, height: d.size, background: d.color, animationDelay: `${i * 0.3}s` }} />
      ))}

      <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col items-center text-center">
        <span className="label-mono !text-mint">New reply</span>
        <h1 className="mt-4 font-display text-[44px] font-extrabold leading-none text-white md:text-[48px]">They replied!</h1>

        <div className="mt-8 flex items-center">
          <span className="inline-flex h-[120px] w-[120px] items-center justify-center rounded-full border-[3px] border-mint bg-purple text-[16px] font-semibold text-white">You</span>
          <span className="-ml-6 inline-flex h-[120px] w-[120px] items-center justify-center rounded-full border-[3px] border-mint bg-lavender text-[16px] font-semibold text-purple">{first}</span>
        </div>

        <p className="mt-7 text-[17px] leading-relaxed text-white/85">
          {c.contact_name}
          {c.contact_title ? `, ${c.contact_title}` : ""} at {c.company_name}, answered your {c.job_title ?? "job"} email.
        </p>

        {snippet ? <div className="mt-5 w-full rounded-[22px] bg-white px-5 py-4 text-left text-[16px] leading-relaxed text-ink">&ldquo;{snippet}&rdquo;</div> : null}

        <div className="mt-auto flex w-full flex-col gap-3 pt-8">
          <span onClick={dismiss} className="flex">
            <PillLink href={`/inbox/${c.id}`} variant="mint" size="lg" full>
              Reply now
            </PillLink>
          </span>
          <PillButton variant="outline-light" size="lg" full onClick={dismiss}>
            Keep swiping
          </PillButton>
        </div>
      </div>
    </div>
  );
}
