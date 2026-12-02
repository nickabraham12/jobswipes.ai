import { USE_MOCKS } from "@/lib/env";
import { HttpError, hashString, withBackoff } from "@/lib/providers/backoff";
import { logProviderCall } from "@/lib/providers/log";
import type { EmailVerification } from "@/lib/providers/types";

export interface EmailVerifier {
  check(userId: string, email: string): Promise<EmailVerification>;
}

class MockNeverBounce implements EmailVerifier {
  async check(userId: string, email: string): Promise<EmailVerification> {
    await logProviderCall({ userId, provider: "neverbounce", endpoint: "single/check", creditsUsed: 1, costUsd: 0.008 });
    // Deterministic: most addresses verify; a minority fail so the "only
    // verified emails reach the deck" rule is still demonstrated.
    const h = hashString(email) % 20;
    if (h < 17) return "valid";
    if (h === 17) return "catchall";
    if (h === 18) return "unknown";
    return "invalid";
  }
}

class RealNeverBounce implements EmailVerifier {
  async check(userId: string, email: string): Promise<EmailVerification> {
    const key = process.env.NEVERBOUNCE_API_KEY;
    if (!key) throw new Error("NEVERBOUNCE_API_KEY not set.");
    const result = await withBackoff(async () => {
      const url = `https://api.neverbounce.com/v4/single/check?key=${key}&email=${encodeURIComponent(email)}`;
      const res = await fetch(url);
      if (!res.ok) throw new HttpError(res.status, `neverbounce ${res.status}`);
      return (await res.json()) as { result: string };
    });
    await logProviderCall({ userId, provider: "neverbounce", endpoint: "single/check", creditsUsed: 1, costUsd: 0.008 });
    const r = result.result;
    if (r === "valid") return "valid";
    if (r === "catchall") return "catchall";
    if (r === "invalid") return "invalid";
    if (r === "disposable") return "disposable";
    return "unknown";
  }
}

export function emailVerifier(): EmailVerifier {
  return USE_MOCKS ? new MockNeverBounce() : new RealNeverBounce();
}
