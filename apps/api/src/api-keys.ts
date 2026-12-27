import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "./db/index.ts";
import { apiKey as apiKeyTable, user as userTable } from "./db/schema.ts";

export type ApiKeyScope = "read" | "write";

export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex");
}

export function generateApiKey(): {
  plaintext: string;
  prefix: string;
  hash: string;
} {
  const token = randomBytes(24).toString("hex");
  const plaintext = `mdw_${token}`;
  return {
    plaintext,
    prefix: plaintext.slice(0, 12),
    hash: hashApiKey(plaintext),
  };
}

export async function resolveApiKeyFromHeaders(headers: Headers): Promise<{
  user: { id: string; name: string; email: string };
  scope: ApiKeyScope;
  keyId: string;
} | null> {
  const authHeader = headers.get("authorization");
  if (!authHeader?.startsWith("Bearer mdw_")) return null;

  const plaintext = authHeader.slice(7).trim();
  if (!plaintext) return null;

  const keyHash = hashApiKey(plaintext);
  const [row] = await db
    .select({
      keyId: apiKeyTable.id,
      scope: apiKeyTable.scope,
      expiresAt: apiKeyTable.expiresAt,
      userId: userTable.id,
      userName: userTable.name,
      userEmail: userTable.email,
    })
    .from(apiKeyTable)
    .innerJoin(userTable, eq(apiKeyTable.userId, userTable.id))
    .where(eq(apiKeyTable.keyHash, keyHash))
    .limit(1);

  if (!row) return null;
  if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) {
    return null;
  }

  // Update lastUsedAt without blocking the request path.
  db.update(apiKeyTable)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeyTable.id, row.keyId))
    .run();

  return {
    user: {
      id: row.userId,
      name: row.userName,
      email: row.userEmail,
    },
    scope: row.scope === "read" ? "read" : "write",
    keyId: row.keyId,
  };
}

export function extractReferrerHost(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.hostname.toLowerCase().slice(0, 120);
  } catch {
    return null;
  }
}

export function isLikelyBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  return /bot|crawl|spider|preview|whatsapp|discordbot|linkedinbot|slackbot|twitterbot|facebookexternalhit|curl|wget/i.test(
    userAgent,
  );
}
