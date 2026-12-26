import { getServerApiUrl } from "./api";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
}

export async function getServerAllowSignup(): Promise<boolean> {
  try {
    const res = await fetch(`${getServerApiUrl()}/api/status`);
    if (!res.ok) return true;
    const data = (await res.json()) as { allowSignup?: boolean };
    return data.allowSignup !== false;
  } catch {
    return true;
  }
}

export async function getServerSession(
  cookieHeader: string | null,
): Promise<SessionUser | null> {
  if (!cookieHeader) return null;
  try {
    const res = await fetch(`${getServerApiUrl()}/api/auth/get-session`, {
      headers: { Cookie: cookieHeader },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: SessionUser } | null;
    return data?.user ?? null;
  } catch {
    return null;
  }
}
