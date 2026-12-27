import { cors } from "@elysiajs/cors";
import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
} from "drizzle-orm";
import { Elysia, t } from "elysia";
import {
  extractReferrerHost,
  generateApiKey,
  isLikelyBot,
  resolveApiKeyFromHeaders,
} from "./api-keys.ts";
import { auth } from "./auth.ts";
import { db } from "./db/index.ts";
import {
  apiKey as apiKeyTable,
  passkey as passkeyTable,
  post,
  postView,
  user as userTable,
} from "./db/schema.ts";
import { allowedOrigins, env } from "./env.ts";
import {
  logRequest,
  normalizeRoutePath,
  recordRequest,
  renderPrometheusMetrics,
} from "./observability.ts";
import {
  invalidateOgCache,
  renderPostOgImage,
  renderSiteOgImage,
} from "./og.ts";
import { isSignupAllowed } from "./signup-policy.ts";
import { createPendingSignup, prunePendingSignups } from "./signup-store.ts";

const VERSION = "0.2.0";
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const SIGNUP_RATE_LIMIT_MAX = 5;
const CLI_AUTH_INIT_RATE_LIMIT_MAX = 10;
const OG_RATE_LIMIT_MAX = 60;
const VIEW_TRACK_RATE_LIMIT_MAX = 10;
const POST_VIEW_RETENTION_DAYS = 30;
const MAX_MAP_ENTRIES = 10_000;
const CLI_AUTH_TTL_MS = 5 * 60_000;

const rateLimitMap = new Map<string, number[]>();
const cliAuthMap = new Map<
  string,
  { token: string | null; expiresAt: number }
>();

function pruneExpiredPosts(now: number): void {
  try {
    const expired = db
      .select({ id: post.id })
      .from(post)
      .where(and(isNotNull(post.expiresAt), lte(post.expiresAt, new Date(now))))
      .all();
    for (const row of expired) {
      db.delete(post).where(eq(post.id, row.id)).run();
      invalidateOgCache(row.id);
    }
  } catch (err) {
    console.error("Failed to prune expired posts:", err);
  }
}

function pruneOldViews(now: number): void {
  try {
    const cutoff = new Date(
      now - POST_VIEW_RETENTION_DAYS * 24 * 60 * 60 * 1000,
    )
      .toISOString()
      .slice(0, 10);
    db.delete(postView).where(lt(postView.day, cutoff)).run();
  } catch (err) {
    console.error("Failed to prune old post views:", err);
  }
}

// Periodic cleanup to keep in-memory maps bounded on long-running VPS processes.
function pruneStores() {
  const now = Date.now();
  for (const [key, timestamps] of rateLimitMap.entries()) {
    const recent = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (recent.length === 0) {
      rateLimitMap.delete(key);
    } else {
      rateLimitMap.set(key, recent);
    }
  }
  for (const [code, entry] of cliAuthMap.entries()) {
    if (now > entry.expiresAt) {
      cliAuthMap.delete(code);
    }
  }
  prunePendingSignups(now);
  pruneExpiredPosts(now);
  pruneOldViews(now);
}

function ttlToExpiresAt(ttl?: "24h" | "7d" | "never"): Date | null | undefined {
  if (ttl === undefined) return undefined;
  if (ttl === "never") return null;
  if (ttl === "24h") return new Date(Date.now() + 24 * 60 * 60 * 1000);
  if (ttl === "7d") return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return undefined;
}

function isPostExpired(expiresAt: Date | null | undefined): boolean {
  return Boolean(expiresAt && expiresAt.getTime() <= Date.now());
}

const cleanupTimer = setInterval(pruneStores, 60_000);
if (typeof cleanupTimer === "object" && "unref" in cleanupTimer) {
  cleanupTimer.unref();
}

function generatePostId(): string {
  return crypto.randomUUID().replaceAll("-", "").slice(0, 12);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function checkRateLimit(key: string, maxRequests: number): boolean {
  const now = Date.now();
  if (rateLimitMap.size >= MAX_MAP_ENTRIES && !rateLimitMap.has(key)) {
    pruneStores();
    if (rateLimitMap.size >= MAX_MAP_ENTRIES) {
      return false;
    }
  }
  const recent = (rateLimitMap.get(key) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
  );
  if (recent.length >= maxRequests) {
    return false;
  }
  recent.push(now);
  rateLimitMap.set(key, recent);
  return true;
}

async function resolveUniqueSlug(
  desired: string,
  excludeId?: string,
): Promise<string | null> {
  const base = slugify(desired);
  if (!base) return null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate =
      attempt === 0 ? base : `${base}-${crypto.randomUUID().slice(0, 6)}`;
    const [existing] = await db
      .select({ id: post.id })
      .from(post)
      .where(or(eq(post.slug, candidate), eq(post.id, candidate)))
      .limit(1);
    if (!existing || existing.id === excludeId) {
      return candidate;
    }
  }

  return `${base}-${crypto.randomUUID().replaceAll("-", "").slice(0, 8)}`;
}

// Prefer proxy-overwritten X-Real-IP / CF-Connecting-IP; fall back to rightmost X-Forwarded-For.
function getClientIp(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1] ?? "local";
  }
  return "local";
}

const requestMeta = new WeakMap<
  Request,
  { start: number; requestId: string }
>();

export const app = new Elysia()
  .onRequest(({ request, set }) => {
    const requestId =
      request.headers.get("x-request-id")?.trim() || crypto.randomUUID();
    requestMeta.set(request, { start: performance.now(), requestId });
    set.headers["x-request-id"] = requestId;
  })
  .onAfterResponse(({ request, set }) => {
    const meta = requestMeta.get(request);
    if (!meta) return;
    requestMeta.delete(request);
    const durationMs = performance.now() - meta.start;
    const status = typeof set.status === "number" ? set.status : 200;
    const url = new URL(request.url);
    const path = normalizeRoutePath(url.pathname);
    recordRequest(status, durationMs);
    logRequest({
      requestId: meta.requestId,
      method: request.method,
      path,
      status,
      durationMs,
    });
  })
  .onError(({ code, error, set }) => {
    if (code === "VALIDATION") {
      set.status = 400;
      return { error: "Invalid request payload" };
    }
    if (code === "NOT_FOUND") {
      set.status = 404;
      return { error: "Not found" };
    }
    console.error("API error:", error);
    set.status = 500;
    return {
      error:
        env.nodeEnv === "production"
          ? "Internal server error"
          : error instanceof Error
            ? error.message
            : "Internal server error",
    };
  })
  .use(
    cors({
      origin: allowedOrigins,
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  )
  .mount(auth.handler)
  .macro({
    sessionAuth: {
      async resolve({ request: { headers }, status }) {
        const result = await auth.api.getSession({ headers });
        if (!result) {
          return status(401, { error: "Unauthorized" });
        }
        return {
          user: result.user,
          session: result.session,
        };
      },
    },
    auth: {
      async resolve({ request: { headers }, status }) {
        const result = await auth.api.getSession({ headers });
        if (result) {
          return {
            user: {
              id: result.user.id,
              name: result.user.name,
              email: result.user.email,
            },
            apiKeyScope: "write" as "read" | "write",
          };
        }
        const keyAuth = await resolveApiKeyFromHeaders(headers);
        if (keyAuth) {
          return {
            user: keyAuth.user,
            apiKeyScope: keyAuth.scope as "read" | "write",
          };
        }
        return status(401, { error: "Unauthorized" });
      },
    },
  })
  .get("/api/health", () => ({ ok: true, version: VERSION }))
  .get("/api/metrics", async () => {
    const [row] = await db.select({ value: count() }).from(post);
    return new Response(renderPrometheusMetrics(row?.value ?? 0), {
      headers: {
        "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  })
  .get("/api/og/default.png", async ({ request: { headers }, set }) => {
    const ip = getClientIp(headers);
    if (!checkRateLimit(`og:${ip}`, OG_RATE_LIMIT_MAX)) {
      set.status = 429;
      return { error: "Too many requests" };
    }
    const { png, etag } = await renderSiteOgImage();
    if (headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers: { ETag: etag } });
    }
    return new Response(png, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control":
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        ETag: etag,
      },
    });
  })
  .get("/api/og/:id", async ({ params: { id }, request: { headers }, set }) => {
    const ip = getClientIp(headers);
    if (!checkRateLimit(`og:${ip}`, OG_RATE_LIMIT_MAX)) {
      set.status = 429;
      return { error: "Too many requests" };
    }
    const cleanId = id.endsWith(".png") ? id.slice(0, -4) : id;
    const [found] = await db
      .select({
        id: post.id,
        slug: post.slug,
        title: post.title,
        content: post.content,
        authorName: userTable.name,
        expiresAt: post.expiresAt,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
      })
      .from(post)
      .leftJoin(userTable, eq(post.userId, userTable.id))
      .where(or(eq(post.id, cleanId), eq(post.slug, cleanId)))
      .limit(1);

    if (!found || isPostExpired(found.expiresAt)) {
      set.status = 404;
      return { error: "Post not found" };
    }

    const { png, etag } = await renderPostOgImage(found);
    if (headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers: { ETag: etag } });
    }
    return new Response(png, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control":
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        ETag: etag,
      },
    });
  })
  .post(
    "/api/auth/passkey-signup-init",
    async ({ body, request: { headers }, set }) => {
      const ip = getClientIp(headers);
      if (!checkRateLimit(`signup:${ip}`, SIGNUP_RATE_LIMIT_MAX)) {
        set.status = 429;
        return { error: "Too many sign-up attempts. Please wait a minute." };
      }
      if (!(await isSignupAllowed())) {
        set.status = 403;
        return { error: "Registration is disabled on this instance" };
      }
      const email = body.email.trim().toLowerCase();
      const name = body.name.trim();
      if (!name) {
        set.status = 400;
        return { error: "Name is required" };
      }
      const [existing] = await db
        .select({ id: userTable.id })
        .from(userTable)
        .where(eq(userTable.email, email))
        .limit(1);
      if (existing) {
        const [existingPasskey] = await db
          .select({ id: passkeyTable.id })
          .from(passkeyTable)
          .where(eq(passkeyTable.userId, existing.id))
          .limit(1);
        if (existingPasskey) {
          set.status = 409;
          return {
            error:
              "An account with this email already exists. Sign in with your passkey.",
          };
        }
        // Safe reuse: user cancelled WebAuthn before registering a passkey.
        await db
          .update(userTable)
          .set({ name, updatedAt: new Date() })
          .where(eq(userTable.id, existing.id));
      }
      const context = createPendingSignup(name, email);
      if (!context) {
        set.status = 429;
        return { error: "Server busy. Please try again in a minute." };
      }
      return { context };
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 80 }),
        email: t.String({ format: "email" }),
      }),
    },
  )
  .get("/api/status", async () => {
    const [[row], allowSignup] = await Promise.all([
      db.select({ value: count() }).from(post),
      isSignupAllowed(),
    ]);
    return {
      status: "operational",
      version: VERSION,
      allowSignup,
      postCount: row?.value ?? 0,
    };
  })
  .patch(
    "/api/me",
    async ({ body, user, set }) => {
      const name = body.name.trim();
      if (!name) {
        set.status = 400;
        return { error: "Name cannot be empty" };
      }
      const [updated] = await db
        .update(userTable)
        .set({ name, updatedAt: new Date() })
        .where(eq(userTable.id, user.id))
        .returning({
          id: userTable.id,
          name: userTable.name,
          email: userTable.email,
        });
      return updated;
    },
    {
      sessionAuth: true,
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 80 }),
      }),
    },
  )
  .get(
    "/api/api-keys",
    async ({ user }) => {
      return db
        .select({
          id: apiKeyTable.id,
          name: apiKeyTable.name,
          keyPrefix: apiKeyTable.keyPrefix,
          scope: apiKeyTable.scope,
          expiresAt: apiKeyTable.expiresAt,
          lastUsedAt: apiKeyTable.lastUsedAt,
          createdAt: apiKeyTable.createdAt,
        })
        .from(apiKeyTable)
        .where(eq(apiKeyTable.userId, user.id))
        .orderBy(desc(apiKeyTable.createdAt));
    },
    {
      sessionAuth: true,
    },
  )
  .post(
    "/api/api-keys",
    async ({ body, user, set }) => {
      const name = body.name.trim();
      if (!name) {
        set.status = 400;
        return { error: "Key name is required" };
      }
      const { plaintext, prefix, hash } = generateApiKey();
      const now = new Date();
      const expiresAt =
        body.expiresIn === "30d"
          ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
          : body.expiresIn === "90d"
            ? new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000)
            : null;
      const scope = body.scope ?? "write";

      const [created] = await db
        .insert(apiKeyTable)
        .values({
          id: crypto.randomUUID(),
          userId: user.id,
          name,
          keyPrefix: prefix,
          keyHash: hash,
          scope,
          expiresAt,
          lastUsedAt: null,
          createdAt: now,
        })
        .returning({
          id: apiKeyTable.id,
          name: apiKeyTable.name,
          keyPrefix: apiKeyTable.keyPrefix,
          scope: apiKeyTable.scope,
          expiresAt: apiKeyTable.expiresAt,
          lastUsedAt: apiKeyTable.lastUsedAt,
          createdAt: apiKeyTable.createdAt,
        });

      set.status = 201;
      return { ...created, key: plaintext };
    },
    {
      sessionAuth: true,
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 60 }),
        scope: t.Optional(t.Union([t.Literal("read"), t.Literal("write")])),
        expiresIn: t.Optional(
          t.Union([t.Literal("never"), t.Literal("30d"), t.Literal("90d")]),
        ),
      }),
    },
  )
  .delete(
    "/api/api-keys/:id",
    async ({ params: { id }, user, set }) => {
      const [existing] = await db
        .select({ id: apiKeyTable.id, userId: apiKeyTable.userId })
        .from(apiKeyTable)
        .where(eq(apiKeyTable.id, id))
        .limit(1);
      if (!existing) {
        set.status = 404;
        return { error: "API key not found" };
      }
      if (existing.userId !== user.id) {
        set.status = 403;
        return { error: "Forbidden" };
      }
      await db.delete(apiKeyTable).where(eq(apiKeyTable.id, existing.id));
      return { success: true };
    },
    {
      sessionAuth: true,
    },
  )
  .get(
    "/api/analytics",
    async ({ user }) => {
      const userPosts = await db
        .select({
          id: post.id,
          slug: post.slug,
          title: post.title,
        })
        .from(post)
        .where(eq(post.userId, user.id));

      const today = new Date();
      const days: string[] = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(today);
        d.setUTCDate(today.getUTCDate() - i);
        days.push(d.toISOString().slice(0, 10));
      }
      const cutoffDay = days[0]!;

      if (userPosts.length === 0) {
        return {
          totalViews: 0,
          daily: days.map((day) => ({ day, views: 0 })),
          byPost: [],
          topReferrers: [],
        };
      }

      const views = await db
        .select({
          postId: postView.postId,
          day: postView.day,
          referrer: postView.referrer,
        })
        .from(postView)
        .innerJoin(post, eq(postView.postId, post.id))
        .where(and(eq(post.userId, user.id), gte(postView.day, cutoffDay)));

      const dailyMap = new Map<string, number>();
      const postMap = new Map<string, number>();
      const refMap = new Map<string, number>();
      for (const v of views) {
        dailyMap.set(v.day, (dailyMap.get(v.day) ?? 0) + 1);
        postMap.set(v.postId, (postMap.get(v.postId) ?? 0) + 1);
        if (v.referrer) {
          refMap.set(v.referrer, (refMap.get(v.referrer) ?? 0) + 1);
        }
      }

      return {
        totalViews: views.length,
        daily: days.map((day) => ({ day, views: dailyMap.get(day) ?? 0 })),
        byPost: userPosts
          .map((p) => ({
            postId: p.id,
            slug: p.slug,
            title: p.title,
            views: postMap.get(p.id) ?? 0,
          }))
          .sort((a, b) => b.views - a.views),
        topReferrers: Array.from(refMap.entries())
          .map(([referrer, countValue]) => ({ referrer, views: countValue }))
          .sort((a, b) => b.views - a.views)
          .slice(0, 5),
      };
    },
    {
      auth: true,
    },
  )
  .post("/api/cli-auth/init", ({ request: { headers }, set }) => {
    const ip = getClientIp(headers);
    if (!checkRateLimit(`cli-init:${ip}`, CLI_AUTH_INIT_RATE_LIMIT_MAX)) {
      set.status = 429;
      return { error: "Too many login attempts. Please wait a minute." };
    }
    if (cliAuthMap.size >= MAX_MAP_ENTRIES) {
      pruneStores();
      if (cliAuthMap.size >= MAX_MAP_ENTRIES) {
        set.status = 429;
        return { error: "Server busy. Please try again in a minute." };
      }
    }
    const code = crypto.randomUUID();
    cliAuthMap.set(code, {
      token: null,
      expiresAt: Date.now() + CLI_AUTH_TTL_MS,
    });
    return { code };
  })
  .get(
    "/api/cli-auth/poll",
    ({ query: { code }, set }) => {
      const entry = cliAuthMap.get(code);
      if (!entry) {
        set.status = 404;
        return { error: "Code not found or expired" };
      }
      if (Date.now() > entry.expiresAt) {
        cliAuthMap.delete(code);
        set.status = 404;
        return { error: "Code expired" };
      }
      if (entry.token) {
        cliAuthMap.delete(code);
        return { status: "authorized" as const, token: entry.token };
      }
      return { status: "pending" as const };
    },
    {
      query: t.Object({
        code: t.String({ minLength: 1 }),
      }),
    },
  )
  .post(
    "/api/cli-auth/confirm",
    async ({ body: { code }, user, set }) => {
      const entry = cliAuthMap.get(code);
      if (!entry) {
        set.status = 404;
        return { error: "Code not found or expired" };
      }
      if (Date.now() > entry.expiresAt) {
        cliAuthMap.delete(code);
        set.status = 404;
        return { error: "Code expired" };
      }
      // Issue an independent revocable API key for the CLI so logging out the CLI
      // does not terminate the browser session and devices can be revoked individually.
      const { plaintext, prefix, hash } = generateApiKey();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
      await db.insert(apiKeyTable).values({
        id: crypto.randomUUID(),
        userId: user.id,
        name: `CLI (${now.toISOString().slice(0, 10)})`,
        keyPrefix: prefix,
        keyHash: hash,
        scope: "write",
        expiresAt,
        lastUsedAt: null,
        createdAt: now,
      });
      cliAuthMap.set(code, { ...entry, token: plaintext });
      return { success: true };
    },
    {
      sessionAuth: true,
      body: t.Object({
        code: t.String({ minLength: 1 }),
      }),
    },
  )
  .get(
    "/api/posts/:id",
    async ({ params: { id }, query, request: { headers }, set }) => {
      const [found] = await db
        .select({
          id: post.id,
          slug: post.slug,
          title: post.title,
          content: post.content,
          userId: post.userId,
          expiresAt: post.expiresAt,
          createdAt: post.createdAt,
          updatedAt: post.updatedAt,
        })
        .from(post)
        .where(or(eq(post.id, id), eq(post.slug, id)))
        .limit(1);

      if (!found || isPostExpired(found.expiresAt)) {
        set.status = 404;
        return { error: "Post not found" };
      }

      if (
        query.track === "1" &&
        !isLikelyBot(
          headers.get("x-page-user-agent") ?? headers.get("user-agent"),
        ) &&
        checkRateLimit(
          `view:${getClientIp(headers)}:${found.id}`,
          VIEW_TRACK_RATE_LIMIT_MAX,
        )
      ) {
        const refHost = extractReferrerHost(
          headers.get("x-page-referrer") ?? headers.get("referer"),
        );
        const now = new Date();
        db.insert(postView)
          .values({
            id: crypto.randomUUID(),
            postId: found.id,
            day: now.toISOString().slice(0, 10),
            referrer: refHost,
            createdAt: now,
          })
          .run();
      }

      return found;
    },
    {
      query: t.Object({
        track: t.Optional(t.String()),
      }),
    },
  )
  .get(
    "/api/posts",
    async ({ user }) => {
      // Omit full content and expired posts from list endpoint to keep dashboard & CLI fast and consistent.
      const now = new Date();
      return db
        .select({
          id: post.id,
          slug: post.slug,
          title: post.title,
          userId: post.userId,
          expiresAt: post.expiresAt,
          createdAt: post.createdAt,
          updatedAt: post.updatedAt,
        })
        .from(post)
        .where(
          and(
            eq(post.userId, user.id),
            or(isNull(post.expiresAt), gt(post.expiresAt, now)),
          ),
        )
        .orderBy(desc(post.createdAt));
    },
    {
      auth: true,
    },
  )
  .post(
    "/api/posts",
    async ({ body, set, user, apiKeyScope }) => {
      if (apiKeyScope !== "write") {
        set.status = 403;
        return { error: "API key does not have write scope" };
      }
      if (!checkRateLimit(`post:${user.id}`, RATE_LIMIT_MAX_REQUESTS)) {
        set.status = 429;
        return { error: "Too many requests. Please wait a minute." };
      }

      const nowDate = new Date();
      // Distinguish explicit empty string "" (use generated ID) from undefined (derive from title).
      const slug =
        body.slug === ""
          ? null
          : body.slug !== undefined
            ? await resolveUniqueSlug(body.slug)
            : body.title?.trim()
              ? await resolveUniqueSlug(body.title)
              : null;
      const expiresAt = ttlToExpiresAt(body.ttl) ?? null;

      const [created] = await db
        .insert(post)
        .values({
          id: generatePostId(),
          slug,
          title: body.title?.trim() || null,
          content: body.content,
          userId: user.id,
          expiresAt,
          createdAt: nowDate,
          updatedAt: nowDate,
        })
        .returning();

      set.status = 201;
      return created;
    },
    {
      auth: true,
      body: t.Object({
        content: t.String({ minLength: 1, maxLength: 100_000 }),
        title: t.Optional(t.String({ maxLength: 100 })),
        slug: t.Optional(t.String({ maxLength: 80 })),
        ttl: t.Optional(
          t.Union([t.Literal("24h"), t.Literal("7d"), t.Literal("never")]),
        ),
      }),
    },
  )
  .patch(
    "/api/posts/:id",
    async ({ params: { id }, body, user, apiKeyScope, set }) => {
      if (apiKeyScope !== "write") {
        set.status = 403;
        return { error: "API key does not have write scope" };
      }
      if (
        !checkRateLimit(`post-patch:${user.id}`, RATE_LIMIT_MAX_REQUESTS * 2)
      ) {
        set.status = 429;
        return { error: "Too many requests. Please wait a minute." };
      }
      const [existing] = await db
        .select({ id: post.id, userId: post.userId })
        .from(post)
        .where(or(eq(post.id, id), eq(post.slug, id)))
        .limit(1);

      if (!existing) {
        set.status = 404;
        return { error: "Post not found" };
      }
      if (existing.userId !== user.id) {
        set.status = 403;
        return { error: "Unauthorized: You don't own this post" };
      }

      const nextSlug =
        body.slug !== undefined
          ? body.slug.trim()
            ? await resolveUniqueSlug(body.slug.trim(), existing.id)
            : null
          : undefined;
      const nextExpiresAt = ttlToExpiresAt(body.ttl);

      const [updated] = await db
        .update(post)
        .set({
          ...(body.content !== undefined ? { content: body.content } : {}),
          ...(body.title !== undefined
            ? { title: body.title.trim() || null }
            : {}),
          ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
          ...(nextExpiresAt !== undefined ? { expiresAt: nextExpiresAt } : {}),
          updatedAt: new Date(),
        })
        .where(eq(post.id, existing.id))
        .returning();

      invalidateOgCache(existing.id);
      return updated;
    },
    {
      auth: true,
      body: t.Object({
        content: t.Optional(t.String({ minLength: 1, maxLength: 100_000 })),
        title: t.Optional(t.String({ maxLength: 100 })),
        slug: t.Optional(t.String({ maxLength: 80 })),
        ttl: t.Optional(
          t.Union([t.Literal("24h"), t.Literal("7d"), t.Literal("never")]),
        ),
      }),
    },
  )
  .delete(
    "/api/posts/:id",
    async ({ params: { id }, user, apiKeyScope, set }) => {
      if (apiKeyScope !== "write") {
        set.status = 403;
        return { error: "API key does not have write scope" };
      }
      const [existing] = await db
        .select({ id: post.id, userId: post.userId })
        .from(post)
        .where(or(eq(post.id, id), eq(post.slug, id)))
        .limit(1);

      if (!existing) {
        set.status = 404;
        return { error: "Post not found" };
      }
      if (existing.userId !== user.id) {
        set.status = 403;
        return { error: "Unauthorized: You don't own this post" };
      }

      await db.delete(post).where(eq(post.id, existing.id));
      invalidateOgCache(existing.id);
      return { success: true };
    },
    {
      auth: true,
    },
  )
  .all("*", ({ set }) => {
    set.status = 404;
    return { error: "Not found" };
  });

export type App = typeof app;

if (import.meta.main) {
  app.listen(env.port);
  console.log(
    `md-to-web API listening on http://localhost:${app.server?.port ?? env.port}`,
  );
}
