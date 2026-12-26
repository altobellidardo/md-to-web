import { cors } from "@elysiajs/cors";
import { count, desc, eq } from "drizzle-orm";
import { Elysia, t } from "elysia";
import { auth } from "./auth.ts";
import { db } from "./db/index.ts";
import { post, user as userTable } from "./db/schema.ts";
import { allowedOrigins, env } from "./env.ts";
import { createPendingSignup, prunePendingSignups } from "./signup-store.ts";
import { isSignupAllowed } from "./signup-policy.ts";

const VERSION = "0.2.0";
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;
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

export const app = new Elysia()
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
  .post(
    "/api/auth/passkey-signup-init",
    async ({ body, set }) => {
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
        set.status = 409;
        return {
          error:
            "An account with this email already exists. Sign in with your passkey.",
        };
      }
      const context = createPendingSignup(name, email);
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
  .post("/api/cli-auth/init", () => {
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
    ({ body: { code }, request: { headers }, session, set }) => {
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
      // Forward the exact signed session cookie (handles both HTTP and __Secure- HTTPS cookies).
      const cookieHeader = headers.get("cookie") ?? "";
      const match = cookieHeader.match(
        /(?:__Secure-)?better-auth\.session_token=[^;\s]+/,
      );
      const token = match ? match[0] : session.token;
      cliAuthMap.set(code, { ...entry, token });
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
        title: post.title,
        content: post.content,
        userId: post.userId,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
      })
      .from(post)
      .where(eq(post.id, id))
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
      return db
        .select({
          id: post.id,
          title: post.title,
          content: post.content,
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
      const now = Date.now();
      const recent = (rateLimitMap.get(user.id) ?? []).filter(
        (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
      );
      if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
        set.status = 429;
        return { error: "Too many requests. Please wait a minute." };
      }
      recent.push(now);
      rateLimitMap.set(user.id, recent);

      const nowDate = new Date(now);
      const [created] = await db
        .insert(post)
        .values({
          id: generatePostId(),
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
      }),
    },
  )
  .patch(
    "/api/posts/:id",
    async ({ params: { id }, body, user, set }) => {
      const [existing] = await db
        .select({ id: post.id, userId: post.userId })
        .from(post)
        .where(eq(post.id, id))
        .limit(1);

      if (!existing) {
        set.status = 404;
        return { error: "Post not found" };
      }
      if (existing.userId !== user.id) {
        set.status = 403;
        return { error: "Unauthorized: You don't own this post" };
      }

      const [updated] = await db
        .update(post)
        .set({
          ...(body.content !== undefined ? { content: body.content } : {}),
          ...(body.title !== undefined
            ? { title: body.title.trim() || null }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(post.id, id))
        .returning();

      return updated;
    },
    {
      auth: true,
      body: t.Object({
        content: t.Optional(t.String({ minLength: 1, maxLength: 100_000 })),
        title: t.Optional(t.String({ maxLength: 100 })),
      }),
    },
  )
  .delete(
    "/api/posts/:id",
    async ({ params: { id }, user, set }) => {
      const [existing] = await db
        .select({ id: post.id, userId: post.userId })
        .from(post)
        .where(eq(post.id, id))
        .limit(1);

      if (!existing) {
        set.status = 404;
        return { error: "Post not found" };
      }
      if (existing.userId !== user.id) {
        set.status = 403;
        return { error: "Unauthorized: You don't own this post" };
      }

      await db.delete(post).where(eq(post.id, id));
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
