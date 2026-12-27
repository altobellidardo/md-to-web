import { cors } from "@elysiajs/cors";
import { count, desc, eq, or } from "drizzle-orm";
import { Elysia, t } from "elysia";
import { auth } from "./auth.ts";
import { db } from "./db/index.ts";
import {
  passkey as passkeyTable,
  post,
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
const MAX_MAP_ENTRIES = 10_000;
const CLI_AUTH_TTL_MS = 5 * 60_000;

const rateLimitMap = new Map<string, number[]>();
const cliAuthMap = new Map<
  string,
  { token: string | null; expiresAt: number }
>();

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
    auth: {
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
    const { png, etag } = await renderSiteOgImage(
      headers.get("host") ?? undefined,
    );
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
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
      })
      .from(post)
      .leftJoin(userTable, eq(post.userId, userTable.id))
      .where(or(eq(post.id, cleanId), eq(post.slug, cleanId)))
      .limit(1);

    if (!found) {
      set.status = 404;
      return { error: "Post not found" };
    }

    const { png, etag } = await renderPostOgImage(
      found,
      headers.get("host") ?? undefined,
    );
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
      auth: true,
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 80 }),
      }),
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
    ({ body: { code }, request: { headers }, set }) => {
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
      const cookieHeader = headers.get("cookie") ?? "";
      const match = cookieHeader.match(
        /(?:__Secure-)?better-auth\.session_token=[^;\s]+/,
      );
      if (!match) {
        set.status = 401;
        return { error: "Missing signed session cookie" };
      }
      cliAuthMap.set(code, { ...entry, token: match[0] });
      return { success: true };
    },
    {
      auth: true,
      body: t.Object({
        code: t.String({ minLength: 1 }),
      }),
    },
  )
  .get("/api/posts/:id", async ({ params: { id }, set }) => {
    const [found] = await db
      .select({
        id: post.id,
        slug: post.slug,
        title: post.title,
        content: post.content,
        userId: post.userId,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
      })
      .from(post)
      .where(or(eq(post.id, id), eq(post.slug, id)))
      .limit(1);

    if (!found) {
      set.status = 404;
      return { error: "Post not found" };
    }
    return found;
  })
  .get(
    "/api/posts",
    async ({ user }) => {
      // Omit full content from list endpoint to keep dashboard & CLI fast and low-RAM.
      return db
        .select({
          id: post.id,
          slug: post.slug,
          title: post.title,
          userId: post.userId,
          createdAt: post.createdAt,
          updatedAt: post.updatedAt,
        })
        .from(post)
        .where(eq(post.userId, user.id))
        .orderBy(desc(post.createdAt));
    },
    {
      auth: true,
    },
  )
  .post(
    "/api/posts",
    async ({ body, set, user }) => {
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

      const [created] = await db
        .insert(post)
        .values({
          id: generatePostId(),
          slug,
          title: body.title?.trim() || null,
          content: body.content,
          userId: user.id,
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
      }),
    },
  )
  .patch(
    "/api/posts/:id",
    async ({ params: { id }, body, user, set }) => {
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

      const [updated] = await db
        .update(post)
        .set({
          ...(body.content !== undefined ? { content: body.content } : {}),
          ...(body.title !== undefined
            ? { title: body.title.trim() || null }
            : {}),
          ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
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
      }),
    },
  )
  .delete(
    "/api/posts/:id",
    async ({ params: { id }, user, set }) => {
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
