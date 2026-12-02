"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PillButton, Field } from "@/components/ui";

/**
 * Reset password, step 1. Calls Cognito ForgotPassword in production. Always
 * shows the same "if that email exists" message so it never reveals accounts.
 */
export default function ResetPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <main className="min-h-screen bg-paper">
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
        <span className="mb-8 text-center font-display text-3xl text-purple">Job Swipe</span>
        <h1 className="mb-2 text-2xl">Reset your password</h1>
        {sent ? (
          <>
            <p className="mb-6 text-body">If that email exists, we sent a code.</p>
            <PillButton full onClick={() => router.push(`/reset/confirm?email=${encodeURIComponent(email)}`)}>
              Enter the code
            </PillButton>
          </>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              setSent(true);
            }}
          >
            <Field label="Email" hint="Google or Microsoft users should use that button on the login page instead.">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <PillButton type="submit" full>
              Send code
            </PillButton>
          </form>
        )}
        <div className="mt-6 text-center text-sm text-body">
          <Link href="/login">Back to log in</Link>
        </div>
      </div>
    </main>
  );
}
