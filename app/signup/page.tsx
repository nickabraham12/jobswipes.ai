import { AuthForm } from "@/components/AuthForm";
import { cognitoConfig, googleSsoEnabled } from "@/lib/auth/cognito";
import { USE_MOCKS } from "@/lib/env";

// Must render per-request: `real`/`googleEnabled` depend on runtime env
// (Cognito config + USE_MOCKS). If statically prerendered, they bake in the
// build-time defaults (mocks on, no Cognito), which makes "Continue with
// Google" fall back to the dev sso() path and hit the real login endpoint
// without a password ("Password is required.").
export const dynamic = "force-dynamic";

export default function SignupPage() {
  const real = Boolean(cognitoConfig()) && !USE_MOCKS;
  return (
    <main className="min-h-screen bg-paper">
      <AuthForm mode="signup" real={real} googleEnabled={googleSsoEnabled()} />
    </main>
  );
}
