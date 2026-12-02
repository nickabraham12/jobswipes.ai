import { AuthForm } from "@/components/AuthForm";
import { cognitoConfig } from "@/lib/auth/cognito";
import { USE_MOCKS } from "@/lib/env";

export default function SignupPage() {
  const real = Boolean(cognitoConfig()) && !USE_MOCKS;
  return (
    <main className="min-h-screen bg-paper">
      <AuthForm mode="signup" real={real} />
    </main>
  );
}
