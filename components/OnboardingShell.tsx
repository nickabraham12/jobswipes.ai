"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Brand, Progress } from "@/components/ui";

const STEPS: { id: Step; label: string; href: string }[] = [
  { id: "email", label: "Connect email", href: "/onboarding/email" },
  { id: "linkedin", label: "LinkedIn profile", href: "/onboarding/linkedin" },
  { id: "roles", label: "Roles you want", href: "/onboarding/roles" },
  { id: "wins", label: "Best wins", href: "/onboarding/wins" },
];
type Step = "email" | "linkedin" | "roles" | "wins";

/**
 * Onboarding frame (wireframes M2–M5 / D2).
 * Mobile: brand (step 1) or back chevron, "N / 4" mono counter, optional Skip,
 * progress bar, heading, body, primary pill pinned to the bottom.
 * Desktop ≥768px: brand-deep left panel "Get in front of the person who hires
 * you." with the 4-step checklist, content on the right with Back pill +
 * counter, and the primary action bottom-right.
 */
export function OnboardingShell({
  step,
  title,
  subtitle,
  children,
  footer,
  onSkip,
}: {
  step: Step;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  onSkip?: () => void;
}) {
  const router = useRouter();
  const idx = STEPS.findIndex((s) => s.id === step);
  const prev = idx > 0 ? STEPS[idx - 1] : null;

  return (
    <main className="min-h-screen bg-paper md:flex">
      {/* Desktop side panel */}
      <aside className="hidden w-[240px] shrink-0 flex-col bg-brand-deep px-7 py-8 text-white md:flex">
        <Brand light />
        <h2 className="mt-8 font-display text-[24px] font-extrabold leading-[1.15] text-white">Get in front of the person who hires you.</h2>
        <p className="mt-3 text-[13px] text-white/70">Four quick steps, then your first matches.</p>
        <ol className="mt-7 flex flex-col gap-4">
          {STEPS.map((s, i) => {
            const state = i < idx ? "done" : i === idx ? "current" : "todo";
            return (
              <li key={s.id} className="flex items-center gap-3 text-[13px]">
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] ${
                    state === "done"
                      ? "bg-mint text-mint-ink"
                      : state === "current"
                        ? "bg-white text-brand-deep"
                        : "border-[1.5px] border-white/40 text-white/60"
                  }`}
                >
                  {state === "done" ? (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  ) : (
                    i + 1
                  )}
                </span>
                <span className={state === "current" ? "font-semibold text-white" : state === "done" ? "text-white/85" : "text-white/60"}>{s.label}</span>
              </li>
            );
          })}
        </ol>
      </aside>

      {/* Content */}
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col px-5 pb-6 pt-7 sm:px-8 md:max-w-none md:px-10 md:pb-10 md:pt-8 lg:px-16">
        <div className="md:mx-auto md:w-full md:max-w-[640px]">
          <header className="flex min-h-[44px] items-center justify-between">
            {prev ? (
              <button
                type="button"
                onClick={() => (prev ? router.push(prev.href) : router.back())}
                className="inline-flex min-h-[44px] items-center gap-2 text-ink md:min-h-[36px] md:rounded-pill md:border-[1.5px] md:border-blush-line md:bg-white md:px-4 md:text-[13px] md:font-semibold"
                aria-label="Back"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="md:hidden">
                  <path d="m15 18-6-6 6-6" />
                </svg>
                <span className="hidden md:inline">Back</span>
              </button>
            ) : (
              <>
                <span className="md:hidden">
                  <Brand />
                </span>
                <span className="hidden md:inline" />
              </>
            )}
            <span className="font-mono text-[13px] text-body">
              {idx + 1} / 4
            </span>
            {onSkip ? (
              <button type="button" onClick={onSkip} className="min-h-[44px] text-[15px] font-semibold text-brand">
                Skip
              </button>
            ) : (
              <span className={prev ? "w-10" : "w-0"} />
            )}
          </header>

          <Progress value={idx + 1} max={4} className="mt-4" />

          <h1 className="mt-7 font-display text-[30px] font-extrabold leading-[1.1] text-ink md:text-[28px]">{title}</h1>
          {subtitle ? <p className="mt-2 text-[16px] leading-relaxed text-body md:text-[14px]">{subtitle}</p> : null}

          <div className="mt-6 flex-1">{children}</div>
        </div>

        {footer ? (
          <div className="sticky bottom-0 mt-auto bg-paper pt-4 md:mx-auto md:w-full md:max-w-[640px] md:flex md:justify-end">
            <div className="pb-[env(safe-area-inset-bottom)] md:[&>button]:w-auto md:[&>button]:min-w-[120px]">{footer}</div>
          </div>
        ) : null}
      </div>
    </main>
  );
}

export { STEPS as ONBOARDING_STEPS };
export type { Step as OnboardingStep };

/** Small blush info note used on onboarding screens. */
export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-[16px] bg-blush px-4 py-3 text-[14px] text-ink">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-body">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4M12 16h.01" />
      </svg>
      <span>{children}</span>
    </div>
  );
}