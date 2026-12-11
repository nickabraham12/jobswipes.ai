"use client";

import { useEffect } from "react";
import { PillButton } from "@/components/ui";

/** Root error boundary. Keeps a crash on-brand instead of the default overlay. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[app error]", error.digest ?? "", error.message);
  }, [error]);

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-paper-2 px-6 text-center">
      <h1 className="font-display text-[26px] font-extrabold text-ink">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-ui text-body">
        That screen hit an error. You can try again — if it keeps happening, head back to your campaigns.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <PillButton onClick={reset}>Try again</PillButton>
        <PillButton variant="secondary" onClick={() => (window.location.href = "/campaigns")}>
          Back to campaigns
        </PillButton>
      </div>
    </main>
  );
}
