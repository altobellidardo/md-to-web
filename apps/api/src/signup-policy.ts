import { countDistinct } from "drizzle-orm";
import { db } from "./db/index.ts";
import { passkey } from "./db/schema.ts";
import { env } from "./env.ts";

/**
 * When ALLOW_SIGNUP=false, allow ONLY the first user to complete passkey registration.
 * Counts users that actually have >= 1 registered passkey so cancelling a WebAuthn prompt
 * can never permanently lock out a fresh self-hosted instance.
 */
export async function isSignupAllowed(): Promise<boolean> {
  if (env.allowSignup) return true;
  const [row] = await db
    .select({ value: countDistinct(passkey.userId) })
    .from(passkey);
  return (row?.value ?? 0) === 0;
}
