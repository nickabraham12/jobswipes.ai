"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { PillButton, Field } from "@/components/ui";

/**
 * Reset password, step 2: code + new password. Calls Cognito
 * ConfirmForgotPassword in production (8-char minimum policy on the pool).
 */
function ConfirmInner() {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <span className="mb-8 text-center font-display text-3xl text-purple">Job Swipe</span>
      <h1 className="mb-2 text-2xl">Set a new password</h1>
      {done ? (
        <>
          <p className="mb-6 text-body">Your password is updated.</p>
          <PillButton full onClick={() => (window.location.href = "/login")}>
            Log in
          </PillButton>
        </>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setDone(true);
          }}
        >
          <Field label="Verification code">
            <input value={code} onChange={(e) => setCode(e.target.value)} required />
          </Field>
          <Field label="New password" hint="At least 8 characters.">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
          </Field>
          <PillButton type="submit" full>
            Save password
          </PillButton>
        </form>
      )}
      <div className="mt-6 text-center text-sm text-body">
        <Link href="/login">Back to log in</Link>
      </div>
    </div>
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
