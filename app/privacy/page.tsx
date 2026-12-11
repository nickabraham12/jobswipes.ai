import Link from "next/link";

export const metadata = { title: "Privacy Policy · Job Swipe" };

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-paper px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-[720px]">
        <Link href="/login" className="text-[13px] font-semibold text-brand underline">
          ← Back
        </Link>
        <h1 className="mt-4 font-display text-[30px] font-extrabold text-ink">Privacy Policy</h1>
        <p className="mt-2 text-[13px] text-body">Last updated: December 11, 2026</p>

        <div className="mt-6 flex flex-col gap-5 text-[15px] leading-relaxed text-body">
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">What we collect</h2>
            <p className="mt-2">
              Your account email, your profile details (roles, wins, an optional LinkedIn URL and resume), the
              campaigns you create, and the emails and replies in conversations you start through the app.
            </p>
          </section>
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">How we use it</h2>
            <p className="mt-2">
              To find relevant jobs and decision makers, draft personalized emails, send them from your connected
              inbox at your request, and show you replies. We do not sell your personal data.
            </p>
          </section>
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">Connected inboxes</h2>
            <p className="mt-2">
              Inbox access is used only to send the emails you approve and to detect replies to those threads. We do
              not read unrelated mail. Disconnecting an inbox from Settings revokes that access.
            </p>
          </section>
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">Storage &amp; security</h2>
            <p className="mt-2">
              Data is stored in a private database and files (resume / LinkedIn PDF) in private storage, encrypted in
              transit and at rest. Access is scoped to your account.
            </p>
          </section>
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">Deleting your data</h2>
            <p className="mt-2">
              Deleting your account removes your records, uploaded files, and sign-in identity. This action is
              permanent.
            </p>
          </section>
          <section>
            <h2 className="font-display text-[18px] font-bold text-ink">Contact</h2>
            <p className="mt-2">For privacy questions or data requests, contact us through the app&apos;s support channel.</p>
          </section>
        </div>

        <p className="mt-8 text-[13px] text-body">
          See also our{" "}
          <Link href="/terms" className="font-semibold text-brand underline">
            Terms of Service
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
