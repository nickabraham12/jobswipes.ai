"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mail } from "lucide-react";
import { postJson } from "@/lib/client/api";
import { PillButton, Field } from "@/components/ui";

/**
 * Sign up / log in. Google, Microsoft, or email + password. In mock mode every
 * path sets a dev session via /api/auth/dev-login; in production these become
 * Cognito hosted sign-in (email + password, Google, Microsoft).
 */
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function go(withEmail?: string) {
    setErr(null);
    setBusy(withEmail ? "email" : "sso");
    try {
      await postJson("/api/auth/dev-login", withEmail ? { email: withEmail } : {});
      router.push("/campaigns");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <div className="mb-8 text-center">
        <span className="font-display text-3xl text-purple">Job Swipe</span>
        <p className="mt-2 text-body">
          {mode === "signup" ? "Create your account" : "Welcome back"}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <PillButton variant="secondary" full onClick={() => go("google.user@example.com")} disabled={!!busy}>
          Continue with Google
        </PillButton>
        <PillButton variant="secondary" full onClick={() => go("outlook.user@example.com")} disabled={!!busy}>
          Continue with Microsoft
        </PillButton>
      </div>

      <div className="my-6 flex items-center gap-3 text-body">
        <span className="h-px flex-1 bg-line" />
        <span className="label-mono">or</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (email) go(email);
        }}
      >
        <Field label="Email">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required />
        </Field>
        <Field label="Password">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8+ characters" minLength={8} />
        </Field>
        {err ? <p className="text-sm text-butter-ink">{err}</p> : null}
        <PillButton type="submit" full disabled={busy === "email"}>
          <Mail size={18} /> {mode === "signup" ? "Sign up" : "Log in"}
        </PillButton>
      </form>

      <div className="mt-6 text-center text-sm text-body">
        {mode === "signup" ? (
          <>
            Already have an account? <Link href="/login">Log in</Link>
          </>
        ) : (
          <>
            New here? <Link href="/signup">Create an account</Link> · <Link href="/reset">Forgot password?</Link>
          </>
        )}
      </div>
    </div>
  );
}
