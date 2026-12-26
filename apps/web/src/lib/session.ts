import { getServerApiUrl } from "./api";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
}

export interface ServerStatus {
  allowSignup: boolean;
  postCount: number;
}

export async function getServerStatus(): Promise<ServerStatus> {
  try {
    const res = await fetch(`${getServerApiUrl()}/api/status`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { allowSignup: true, postCount: 0 };
    const data = (await res.json()) as {
      allowSignup?: boolean;
      postCount?: number;
    };
    return {
      allowSignup: data.allowSignup !== false,
      postCount: typeof data.postCount === "number" ? data.postCount : 0,
    };
  } catch {
    return { allowSignup: true, postCount: 0 };
  }
}

export async function getServerAllowSignup(): Promise<boolean> {
  const status = await getServerStatus();
  return status.allowSignup;
}

export async function getServerSession(
  cookieHeader: string | null,
): Promise<SessionUser | null> {
  if (!cookieHeader) return null;
  try {
    const res = await fetch(`${getServerApiUrl()}/api/auth/get-session`, {
      headers: { Cookie: cookieHeader },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: SessionUser } | null;
    return data?.user ?? null;
  } catch {
    return null;
  }
}
