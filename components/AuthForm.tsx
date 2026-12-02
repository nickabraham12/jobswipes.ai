"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mail } from "lucide-react";
import { postJson } from "@/lib/client/api";
import { PillButton, Field } from "@/components/ui";

/**
 * Sign up / log in. Google, Microsoft, or email + password.
 *
 * `real` (Cognito configured, mocks off) switches the email + password flow to
 * the real Cognito endpoints, including an emailed confirmation code on
 * sign-up. In mock/dev mode every path sets a dev session via the same
 * endpoints so local development works without credentials.
 */
export function AuthForm({
  mode,
  real = false,
  googleEnabled = false,
}: {
  mode: "login" | "signup";
  real?: boolean;
  googleEnabled?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"form" | "confirm">("form");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  function done() {
    router.push("/campaigns");
    router.refresh();
  }

  /** Dev/mock SSO: seed a dev session via the login endpoint. */
  async function sso(withEmail: string) {
    setErr(null);
    setBusy("sso");
    try {
      await postJson("/api/auth/login", { email: withEmail });
      done();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  }

  /** Google: real mode -> Cognito Hosted UI; mock mode -> dev session. */
  function startGoogle() {
    if (real) {
      if (!googleEnabled) {
        setErr("Google sign-in isn't set up yet — use email and password.");
        return;
      }
      window.location.href = "/api/auth/oauth?provider=Google";
      return;
    }
    sso("google.user@example.com");
  }

  /** Microsoft SSO is not wired in real mode yet. */
  function startMicrosoft() {
    if (real) {
      setErr("Microsoft sign-in isn't set up yet — use email and password.");
      return;
    }
    sso("outlook.user@example.com");
  }

  async function submitForm() {
    setErr(null);
    if (!email) return;

    if (mode === "signup") {
      if (password.length < 8) return setErr("Password must be at least 8 characters.");
      if (password !== confirm) return setErr("Passwords do not match.");
    } else if (real && !password) {
      return setErr("Enter your password.");
    }

    setBusy("email");
    try {
      if (mode === "signup") {
        const res = await postJson<{ needsConfirmation?: boolean }>("/api/auth/signup", { email, password });
        if (res.needsConfirmation) {
          setNote(`We emailed a confirmation code to ${email}.`);
          setStage("confirm");
          setBusy(null);
          return;
        }
        done();
      } else {
        const res = await postJson<{ ok?: boolean; needsConfirmation?: boolean }>("/api/auth/login", { email, password });
        if (res.needsConfirmation) {
          setNote(`Your account isn't confirmed yet. Enter the code we emailed to ${email}.`);
          setStage("confirm");
          setBusy(null);
          return;
        }
        done();
      }
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  }

  async function submitCode() {
    setErr(null);
    if (!code) return setErr("Enter the confirmation code.");
    setBusy("code");
    try {
      await postJson("/api/auth/confirm", { email, code });
      // Auto sign-in now that the account is confirmed.
      await postJson("/api/auth/login", { email, password });
      done();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  }

  async function resend() {
    setErr(null);
    setNote(null);
    try {
      await postJson("/api/auth/confirm", { email, resend: true });
      setNote(`We sent a new code to ${email}.`);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <div className="mb-8 text-center">
        <span className="font-display text-3xl text-purple">Job Swipe</span>
        <p className="mt-2 text-body">
          {stage === "confirm"
            ? "Confirm your email"
            : mode === "signup"
              ? "Create your account"
              : "Welcome back"}
        </p>
      </div>

      {stage === "confirm" ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submitCode();
          }}
        >
          {note ? <p className="text-sm text-body">{note}</p> : null}
          <Field label="Confirmation code">
            <input
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="6-digit code"
              required
            />
          </Field>
          {err ? <p className="text-sm text-butter-ink">{err}</p> : null}
          <PillButton type="submit" full disabled={busy === "code"}>
            Confirm &amp; continue
          </PillButton>
          <button type="button" className="text-sm text-purple" onClick={resend}>
            Resend code
          </button>
        </form>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <PillButton variant="secondary" full onClick={startGoogle} disabled={!!busy}>
              Continue with Google
            </PillButton>
            <PillButton variant="secondary" full onClick={startMicrosoft} disabled={!!busy}>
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
              submitForm();
            }}
          >
            <Field label="Email">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required />
            </Field>
            <Field label="Password">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8+ characters"
                minLength={8}
                required={mode === "signup" || real}
              />
            </Field>
            {mode === "signup" ? (
              <Field label="Confirm password">
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  minLength={8}
                  required
                />
              </Field>
            ) : null}
            {err ? <p className="text-sm text-butter-ink">{err}</p> : null}
            <PillButton type="submit" full disabled={busy === "email"}>
              <Mail size={18} /> {mode === "signup" ? "Sign up" : "Log in"}
            </PillButton>
          </form>
        </>
      )}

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
