export interface PendingSignup {
  name: string;
  email: string;
  expiresAt: number;
}

const SIGNUP_TTL_MS = 5 * 60_000;
const MAX_PENDING_SIGNUPS = 2_000;
const pendingSignups = new Map<string, PendingSignup>();

export function createPendingSignup(
  name: string,
  email: string,
): string | null {
  prunePendingSignups();
  if (pendingSignups.size >= MAX_PENDING_SIGNUPS) {
    return null;
  }
  const token = crypto.randomUUID();
  pendingSignups.set(token, {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    expiresAt: Date.now() + SIGNUP_TTL_MS,
  });
  return token;
}

export function getPendingSignup(token: string): PendingSignup | null {
  const entry = pendingSignups.get(token);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    pendingSignups.delete(token);
    return null;
  }
  return entry;
}

export function consumePendingSignup(token: string): void {
  pendingSignups.delete(token);
}

export function prunePendingSignups(now = Date.now()): void {
  for (const [token, entry] of pendingSignups.entries()) {
    if (now > entry.expiresAt) {
      pendingSignups.delete(token);
    }
  }
}
