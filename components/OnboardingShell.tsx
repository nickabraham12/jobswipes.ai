"use client";

import type { ReactNode } from "react";

const STEPS = ["email", "linkedin", "roles", "wins"];

export function OnboardingShell({
  step,
  title,
  subtitle,
  children,
  footer,
}: {
  step: "email" | "linkedin" | "roles" | "wins";
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const idx = STEPS.indexOf(step);
  return (
    <main className="min-h-screen bg-paper">
      <div className="mx-auto flex min-h-screen max-w-lg flex-col px-6 py-8">
        <div className="mb-8 flex items-center gap-2">
          {STEPS.map((s, i) => (
            <span
              key={s}
              className={`h-1.5 flex-1 rounded-pill ${i <= idx ? "bg-purple" : "bg-line"}`}
            />
          ))}
        </div>
        <div className="flex flex-1 flex-col">
          <span className="label-mono mb-2">Step {idx + 1} of 4</span>
          <h1 className="mb-2 text-2xl">{title}</h1>
          {subtitle ? <p className="mb-6 text-body">{subtitle}</p> : <div className="mb-2" />}
          <div className="flex-1">{children}</div>
          {footer ? <div className="sticky bottom-0 mt-6 bg-paper pb-4 pt-2">{footer}</div> : null}
        </div>
      </div>
    </main>
  );
}
