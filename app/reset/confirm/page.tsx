"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PillButton, Field } from "@/components/ui";
import { AuthFrame } from "@/components/AuthForm";

/**
 * Reset password, step 2: code + new password. Calls Cognito
 * ConfirmForgotPassword in production (8-char minimum policy on the pool).
 */
function ConfirmInner() {
  const email = useSearchParams().get("email") ?? "";
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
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
        body: JSON.stringify({ email, code, password }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setErr(body.error ?? "Could not reset your password.");
        return;
      }
      setDone(true);
    } catch {
      setErr("Could not reset your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame title="Set a new password." subtitle="Enter the code we emailed you.">
      <h2 className="mb-1 font-display text-[26px] font-extrabold text-ink">Set a new password</h2>
      {done ? (
        <>
          <p className="mb-6 text-[14px] text-body">Your password is updated.</p>
          <PillButton full size="lg" onClick={() => (window.location.href = "/login")}>
            Log in
          </PillButton>
        </>
      ) : (
        <form className="mt-4 flex flex-col gap-4" onSubmit={submit}>
          <Field label="Verification code">
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" required />
          </Field>
          <Field label="New password" hint="At least 8 characters.">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
          </Field>
          {err ? <p className="text-[13px] text-red-600">{err}</p> : null}
          <PillButton type="submit" full size="lg" disabled={busy}>
            {busy ? "Saving…" : "Save password"}
          </PillButton>
        </form>
      )}
      <div className="mt-5 text-center text-sm">
        <Link href="/login" className="font-semibold underline">
          Back to log in
        </Link>
      </div>
    </AuthFrame>
  );
}

export default function ResetConfirmPage() {
  return (
    <main className="min-h-screen bg-paper">
      <Suspense>
        <ConfirmInner />
      </Suspense>
    </main>
  );
}
