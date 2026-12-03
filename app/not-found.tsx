import { PillLink } from "@/components/ui";

/** Root 404. */
export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-paper-2 px-6 text-center">
      <span className="label-mono">Error 404</span>
      <h1 className="mt-2 font-display text-[26px] font-extrabold text-ink">Page not found</h1>
      <p className="mt-2 max-w-sm text-ui text-body">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
      <PillLink href="/campaigns" className="mt-6">
        Back to campaigns
      </PillLink>
    </main>
  );
}
