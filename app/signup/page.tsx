import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { cognitoConfig, googleSsoEnabled } from "@/lib/auth/cognito";
import { USE_MOCKS } from "@/lib/env";

export default function SignupPage() {
  const real = Boolean(cognitoConfig()) && !USE_MOCKS;
  return (
    <main className="min-h-screen bg-paper">
      <Suspense>
        <AuthForm mode="signup" real={real} googleEnabled={googleSsoEnabled()} />
      </Suspense>
    </main>
  );
}
