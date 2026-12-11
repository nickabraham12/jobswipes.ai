import Link from "next/link";

export const metadata = { title: "Terms of Service · Job Swipe" };

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-paper px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-[720px]">
        <Link href="/login" className="text-[13px] font-semibold text-brand underline">
          ← Back
        </Link>
        <h1 className="mt-4 font-display text-[30px] font-extrabold text-ink">Terms of Service</h1>
        <p className="mt-2 text-[13px] text-body">Last updated: December 11, 2026</p>

        <div className="mt-6 flex flex-col gap-5 text-[15px] leading-relaxed text-body">
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">1. What Job Swipe does</h2>
            <p className="mt-2">
              Job Swipe helps you find live job postings, see the likely decision maker, and send a personal
              introduction email from your own connected inbox. You review every message; nothing is sent without
              your explicit action.
            </p>
          </section>
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">2. Your account</h2>
            <p className="mt-2">
              You are responsible for the activity on your account and for the content of the emails you choose to
              send. Use the service lawfully and do not send unsolicited bulk email or anything deceptive.
            </p>
          </section>
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">3. Connected inboxes</h2>
            <p className="mt-2">
              When you connect Gmail or Outlook, you authorize Job Swipe to send and read email on your behalf
              solely to power the features you use. You can disconnect at any time from Settings.
            </p>
          </section>
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">4. Third-party data</h2>
            <p className="mt-2">
              Company and contact information is sourced from third-party providers and may be incomplete or
              inaccurate. Verify details before relying on them.
            </p>
          </section>
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">5. Availability &amp; changes</h2>
            <p className="mt-2">
              The service is provided on an &quot;as is&quot; basis. We may update these terms; continued use after a
              change means you accept the updated terms.
            </p>
          </section>
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">6. Contact</h2>
            <p className="mt-2">Questions about these terms? Reach us through the support channel listed in the app.</p>
          </section>
        </div>

        <p className="mt-8 text-[13px] text-body">
          See also our{" "}
          <Link href="/privacy" className="font-semibold text-brand underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
