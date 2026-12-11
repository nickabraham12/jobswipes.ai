"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PillButton, Field } from "@/components/ui";
import { AuthFrame } from "@/components/AuthForm";

/**
 * Reset password, step 1. Calls Cognito ForgotPassword in production. Always
 * shows the same "if that email exists" message so it never reveals accounts.
 */
export default function ResetPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setErr(body.error ?? "Could not send a reset code.");
        return;
      }
      setSent(true);
    } catch {
      setErr("Could not send a reset code.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-paper">
      <AuthFrame title="Reset your password." subtitle="We'll email you a code to set a new one.">
        <h2 className="mb-1 font-display text-[26px] font-extrabold text-ink">Reset your password</h2>
        {sent ? (
          <>
            <p className="mb-6 text-[14px] text-body">If that email exists, we sent a code.</p>
            <PillButton full size="lg" onClick={() => router.push(`/reset/confirm?email=${encodeURIComponent(email)}`)}>
              Enter the code
            </PillButton>
          </>
        ) : (
          <form className="mt-4 flex flex-col gap-4" onSubmit={submit}>
            <Field label="Email" hint="Google or Microsoft users should use that button on the login page instead.">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" required />
            </Field>
            {err ? <p className="text-[13px] text-red-600">{err}</p> : null}
            <PillButton type="submit" full size="lg" disabled={busy}>
              {busy ? "Sending…" : "Send code"}
            </PillButton>
          </form>
        )}
        <div className="mt-5 text-center text-sm">
          <Link href="/login" className="font-semibold underline">
            Back to log in
          </Link>
        </div>
      </AuthFrame>
    </main>
  );
}
