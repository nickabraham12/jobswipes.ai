"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client/api";
import { PillButton, Field, Brand, Avatar, TagPill } from "@/components/ui";

/**
 * Sign up / log in (wireframes M1 / D1).
 *
 * Mobile: purple-deep hero (brand, tilted sample card, "Swipe right on your
 * next job.") stacked above the form. Desktop ≥768px: split layout, hero on
 * the left (360px), form centred on the right.
 *
 * Flow is email-first like the wireframe: SSO pills, "or", Email, "Continue
 * with email" → password step → (sign-up, real Cognito) confirmation code.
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
  const [stage, setStage] = useState<"email" | "password" | "confirm">("email");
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

  function startMicrosoft() {
    if (real) {
      setErr("Microsoft sign-in isn't set up yet — use email and password.");
      return;
    }
    sso("outlook.user@example.com");
  }

  async function submitPassword() {
    setErr(null);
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

  const heading =
    stage === "confirm" ? "Confirm your email" : stage === "password" ? (mode === "signup" ? "Choose a password" : "Enter your password") : mode === "signup" ? "Create your account" : "Welcome back";
  const sub =
    stage === "confirm"
      ? note
      : stage === "password"
        ? email
        : mode === "signup"
          ? "Takes about 3 minutes to set up."
          : "Log in to keep swiping.";

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Hero panel */}
      <section className="relative overflow-hidden bg-purple-deep px-6 pb-10 pt-8 text-white md:flex md:w-[360px] md:shrink-0 md:flex-col md:px-8 md:py-10">
        <Brand light />
        <div className="mt-6 hidden md:block">
          <h1 className="font-display text-[34px] font-extrabold leading-[1.1] text-white">
            Swipe right
            <br />
            on your next
            <br />
            job.
          </h1>
          <p className="mt-4 max-w-[260px] text-[14px] leading-relaxed text-white/75">
            We find companies that are hiring for your role, then write a personal email to the person you&apos;d report to. You swipe to
            send.
          </p>
        </div>

        <SampleCard className="mx-auto mt-8 md:mx-0 md:mt-8" />

        <h1 className="mt-7 font-display text-[32px] font-extrabold leading-[1.1] text-white md:hidden">Swipe right on your next job.</h1>

        <div className="mt-auto hidden flex-wrap gap-2 pt-10 md:flex">
          {["Sent from your own inbox", "Nothing sends without your swipe", "Company data from ZoomInfo"].map((t) => (
            <span key={t} className="rounded-pill bg-white/10 px-3 py-1.5 text-[12px] font-medium text-white/85">
              {t}
            </span>
          ))}
        </div>
      </section>

      {/* Form column */}
      <section className="flex flex-1 flex-col justify-start bg-paper px-6 py-7 md:items-center md:justify-center md:px-10">
        <div className="w-full md:max-w-[400px]">
          <div className="mb-5 hidden md:block">
            <h2 className="font-display text-[26px] font-extrabold text-ink">{heading}</h2>
            {sub ? <p className="mt-1 text-[13px] text-body">{sub}</p> : null}
          </div>
          {stage !== "email" ? (
            <div className="mb-5 md:hidden">
              <h2 className="font-display text-[24px] font-extrabold text-ink">{heading}</h2>
              {sub ? <p className="mt-1 text-[13px] text-body">{sub}</p> : null}
            </div>
          ) : null}

          {stage === "confirm" ? (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                submitCode();
              }}
            >
              <Field label="Confirmation code">
                <input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" required />
              </Field>
              {err ? <p className="text-sm text-butter-ink">{err}</p> : null}
              <PillButton type="submit" full size="lg" disabled={busy === "code"}>
                Confirm and continue
              </PillButton>
              <button type="button" className="min-h-[44px] text-sm font-semibold text-purple underline" onClick={resend}>
                Resend code
              </button>
            </form>
          ) : stage === "password" ? (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                submitPassword();
              }}
            >
              <Field label="Password">
                <input
                  type="password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8+ characters"
                  minLength={8}
                  required={mode === "signup" || real}
                />
              </Field>
              {mode === "signup" ? (
                <Field label="Confirm password">
                  <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter password" minLength={8} required />
                </Field>
              ) : null}
              {err ? <p className="text-sm text-butter-ink">{err}</p> : null}
              <PillButton type="submit" full size="lg" disabled={busy === "email"}>
                {mode === "signup" ? "Create account" : "Log in"}
              </PillButton>
              <div className="flex items-center justify-between text-sm">
                <button type="button" className="min-h-[44px] font-semibold text-purple underline" onClick={() => setStage("email")}>
                  Use a different email
                </button>
                {mode === "login" ? (
                  <Link href="/reset" className="min-h-[44px] font-semibold underline">
                    Forgot password?
                  </Link>
                ) : null}
              </div>
            </form>
          ) : (
            <>
              <div className="flex flex-col gap-3">
                <PillButton variant="secondary" full size="lg" onClick={startGoogle} disabled={!!busy}>
                  <GoogleIcon /> Continue with Google
                </PillButton>
                <PillButton variant="secondary" full size="lg" onClick={startMicrosoft} disabled={!!busy}>
                  <MicrosoftIcon /> Continue with Microsoft
                </PillButton>
              </div>

              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-line" />
                <span className="text-[13px] text-body">or</span>
                <span className="h-px flex-1 bg-line" />
              </div>

              <form
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  setErr(null);
                  if (email) setStage("password");
                }}
              >
                <Field label="Email">
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" required />
                </Field>
                {err ? <p className="text-sm text-butter-ink">{err}</p> : null}
                <PillButton type="submit" full size="lg">
                  Continue with email
                </PillButton>
              </form>
            </>
          )}

          <div className="mt-5 text-center text-sm text-ink">
            {mode === "signup" ? (
              <>
                Already have an account?{" "}
                <Link href="/login" className="font-semibold underline">
                  Log in
                </Link>
              </>
            ) : (
              <>
                New here?{" "}
                <Link href="/signup" className="font-semibold underline">
                  Create an account
                </Link>
              </>
            )}
          </div>
          <p className="mt-3 text-center text-[12px] text-body">
            By continuing you agree to our{" "}
            <a href="/terms" className="underline">
              Terms
            </a>{" "}
            and{" "}
            <a href="/privacy" className="underline">
              Privacy Policy
            </a>
            .
          </p>
        </div>
      </section>
    </div>
  );
}

/** The tilted sample deck card from the hero. */
function SampleCard({ className = "" }: { className?: string }) {
  return (
    <div className={`w-full max-w-[300px] rotate-[-4deg] rounded-[22px] bg-white p-5 text-ink shadow-[0_18px_40px_rgba(0,0,0,0.3)] ${className}`}>
      <div className="label-mono">Northwind Labs · Raised Series B</div>
      <div className="mt-2 font-display text-[22px] font-extrabold leading-tight">Head of Growth</div>
      <div className="mt-3 flex items-center gap-3">
        <Avatar size={40} solid />
        <div className="min-w-0">
          <div className="text-[15px] font-semibold">Dana Ruiz</div>
          <div className="text-[13px] text-body">VP Marketing · your future boss</div>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-line text-ink">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </span>
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-purple text-white">
          <SendIcon />
        </span>
      </div>
    </div>
  );
}

export function SendIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M21 12h-9" />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <rect x="3" y="3" width="8" height="8" rx="1" />
      <rect x="13" y="3" width="8" height="8" rx="1" />
      <rect x="3" y="13" width="8" height="8" rx="1" />
      <rect x="13" y="13" width="8" height="8" rx="1" />
    </svg>
  );
}

/** Used by reset pages: same brand chrome without the hero copy. */
export function AuthFrame({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <section className="bg-purple-deep px-6 py-8 text-white md:flex md:w-[360px] md:shrink-0 md:flex-col md:px-8 md:py-10">
        <Brand light />
        <h1 className="mt-6 font-display text-[32px] font-extrabold leading-[1.1] text-white md:text-[34px]">{title}</h1>
        {subtitle ? <p className="mt-3 max-w-[260px] text-[14px] text-white/75">{subtitle}</p> : null}
      </section>
      <section className="flex flex-1 flex-col bg-paper px-6 py-7 md:items-center md:justify-center md:px-10">
        <div className="w-full md:max-w-[400px]">{children}</div>
      </section>
    </div>
  );
}
