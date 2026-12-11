import { AuthForm } from "@/components/AuthForm";
import { cognitoConfig, googleSsoEnabled } from "@/lib/auth/cognito";
import { ssoErrorMessage } from "@/lib/auth/sso-errors";
import { USE_MOCKS } from "@/lib/env";

// Same reason as the signup page: `real`/`googleEnabled` are runtime-dependent,
// so this must never be statically prerendered with build-time defaults.
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; reason?: string }> }) {
  const real = Boolean(cognitoConfig()) && !USE_MOCKS;
  const initialError = ssoErrorMessage(await searchParams);
  return (
    <main className="min-h-screen bg-paper">
      <AuthForm mode="login" real={real} googleEnabled={googleSsoEnabled()} initialError={initialError} />
    </main>
  );
}
