import { AuthForm } from "@/components/AuthForm";
import { cognitoConfig, googleSsoEnabled } from "@/lib/auth/cognito";
import { ssoErrorMessage } from "@/lib/auth/sso-errors";
import { USE_MOCKS } from "@/lib/env";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; reason?: string }> }) {
  const real = Boolean(cognitoConfig()) && !USE_MOCKS;
  const initialError = ssoErrorMessage(await searchParams);
  return (
    <main className="min-h-screen bg-paper">
      <AuthForm mode="login" real={real} googleEnabled={googleSsoEnabled()} initialError={initialError} />
    </main>
  );
}
