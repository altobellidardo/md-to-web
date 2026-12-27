import { beforeAll, describe, expect, test } from "bun:test";

process.env.DATABASE_PATH = ":memory:";
process.env.BETTER_AUTH_URL = "http://localhost:3001";
process.env.FRONTEND_URL = "http://localhost:4321";
process.env.BETTER_AUTH_SECRET = "test-secret-for-unit-tests-at-least-32-chars";

const { app } = await import("./index.ts");
const { db } = await import("./db/index.ts");
const {
  passkey: passkeyTable,
  session: sessionTable,
  user: userTable,
} = await import("./db/schema.ts");

let sessionCookie = "";
let postId = "";

describe("md-to-web API", () => {
  beforeAll(async () => {
    const now = new Date();
    const userId = crypto.randomUUID();
    const token = crypto.randomUUID().replaceAll("-", "");

    await db.insert(userTable).values({
      id: userId,
      name: "Test User",
      email: "test@example.com",
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(passkeyTable).values({
      id: crypto.randomUUID(),
      name: "Test Passkey",
      publicKey: "test-public-key",
      userId,
      credentialID: crypto.randomUUID(),
      counter: 0,
      deviceType: "singleDevice",
      backedUp: false,
      createdAt: now,
    });

    await db.insert(sessionTable).values({
      id: crypto.randomUUID(),
      userId,
      token,
      expiresAt: new Date(Date.now() + 3600_000),
      createdAt: now,
      updatedAt: now,
    });

    // Sign session cookie with HMAC-SHA256 using Better Auth's cookie signing format.
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(process.env.BETTER_AUTH_SECRET!),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sigBuf = await crypto.subtle.sign("HMAC", key, encoder.encode(token));
    const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
    sessionCookie = `better-auth.session_token=${encodeURIComponent(`${token}.${sigB64}`)}`;
    expect(sessionCookie.length).toBeGreaterThan(0);
  });

  test("GET /api/health returns ok", async () => {
    const res = await app.handle(
      new Request("http://localhost:3001/api/health"),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { ok: boolean };
    expect(data.ok).toBe(true);
  });

  test("GET /api/status exposes allowSignup flag and postCount", async () => {
    const res = await app.handle(
      new Request("http://localhost:3001/api/status"),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      allowSignup: boolean;
      postCount: number;
    };
    expect(typeof data.allowSignup).toBe("boolean");
    expect(typeof data.postCount).toBe("number");
  });

  test("POST /api/auth/passkey-signup-init creates a context token and rejects duplicate email", async () => {
    const okRes = await app.handle(
      new Request("http://localhost:3001/api/auth/passkey-signup-init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "New User",
          email: "newuser@example.com",
        }),
      }),
    );
    expect(okRes.status).toBe(200);
    const okData = (await okRes.json()) as { context: string };
    expect(typeof okData.context).toBe("string");

    const dupRes = await app.handle(
      new Request("http://localhost:3001/api/auth/passkey-signup-init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Duplicate",
          email: "test@example.com",
        }),
      }),
    );
    expect(dupRes.status).toBe(409);
  });

  test("ALLOW_SIGNUP=false closes registration once a user exists", async () => {
    const { env } = await import("./env.ts");
    const prev = env.allowSignup;
    env.allowSignup = false;
    try {
      const statusRes = await app.handle(
        new Request("http://localhost:3001/api/status"),
      );
      const status = (await statusRes.json()) as { allowSignup: boolean };
      expect(status.allowSignup).toBe(false);

      const blockedRes = await app.handle(
        new Request("http://localhost:3001/api/auth/passkey-signup-init", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Second User",
            email: "second@example.com",
          }),
        }),
      );
      expect(blockedRes.status).toBe(403);
    } finally {
      env.allowSignup = prev;
    }
  });

  test("PATCH /api/me updates the authenticated user name", async () => {
    const res = await app.handle(
      new Request("http://localhost:3001/api/me", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({ name: "Updated Name" }),
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { name: string };
    expect(data.name).toBe("Updated Name");
  });

  test("POST /api/posts requires authentication", async () => {
    const res = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "# Hello" }),
      }),
    );
    expect(res.status).toBe(401);
  });

  test("creates, reads, updates, lists, and deletes a post", async () => {
    const createRes = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          title: "Hello World",
          content: "# Hello\n\nMarkdown body.",
        }),
      }),
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { id: string; title: string };
    expect(created.title).toBe("Hello World");
    postId = created.id;

    const getRes = await app.handle(
      new Request(`http://localhost:3001/api/posts/${postId}`),
    );
    expect(getRes.status).toBe(200);
    const fetched = (await getRes.json()) as { slug: string | null };
    expect(fetched.slug).toBe("hello-world");

    const getBySlugRes = await app.handle(
      new Request("http://localhost:3001/api/posts/hello-world"),
    );
    expect(getBySlugRes.status).toBe(200);

    const patchRes = await app.handle(
      new Request(`http://localhost:3001/api/posts/${postId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          title: "Updated Title",
          content: "# Updated",
        }),
      }),
    );
    expect(patchRes.status).toBe(200);
    const updated = (await patchRes.json()) as { title: string };
    expect(updated.title).toBe("Updated Title");

    const listRes = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        headers: { Cookie: sessionCookie },
      }),
    );
    expect(listRes.status).toBe(200);
    const list = (await listRes.json()) as Array<{ id: string }>;
    expect(list.some((p) => p.id === postId)).toBe(true);

    const delRes = await app.handle(
      new Request(`http://localhost:3001/api/posts/${postId}`, {
        method: "DELETE",
        headers: { Cookie: sessionCookie },
      }),
    );
    expect(delRes.status).toBe(200);
  });

  test("CLI device auth flow returns valid session token", async () => {
    const initRes = await app.handle(
      new Request("http://localhost:3001/api/cli-auth/init", {
        method: "POST",
      }),
    );
    expect(initRes.status).toBe(200);
    const { code } = (await initRes.json()) as { code: string };

    const pendingRes = await app.handle(
      new Request(`http://localhost:3001/api/cli-auth/poll?code=${code}`),
    );
    expect(pendingRes.status).toBe(200);
    expect(await pendingRes.json()).toEqual({ status: "pending" });

    const confirmRes = await app.handle(
      new Request("http://localhost:3001/api/cli-auth/confirm", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({ code }),
      }),
    );
    expect(confirmRes.status).toBe(200);

    const pollRes = await app.handle(
      new Request(`http://localhost:3001/api/cli-auth/poll?code=${code}`),
    );
    expect(pollRes.status).toBe(200);
    const pollData = (await pollRes.json()) as {
      status: string;
      token?: string;
    };
    expect(pollData.status).toBe("authorized");
    expect(typeof pollData.token).toBe("string");
    expect(pollData.token!.length).toBeGreaterThan(10);
  });

  test("unknown routes return clean 404 without leaking routes", async () => {
    const res = await app.handle(
      new Request("http://localhost:3001/api/does-not-exist"),
    );
    expect(res.status).toBe(404);
    const text = await res.text();
    expect(text).not.toContain("registeredRoutes");
  });

  test("enforces slug deduplication, explicit empty slug, and DELETE by slug", async () => {
    const aRes = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({ title: "Same Title", content: "First" }),
      }),
    );
    expect(aRes.status).toBe(201);
    const a = (await aRes.json()) as { id: string; slug: string };
    expect(a.slug).toBe("same-title");

    const bRes = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({ title: "Same Title", content: "Second" }),
      }),
    );
    expect(bRes.status).toBe(201);
    const b = (await bRes.json()) as { id: string; slug: string };
    expect(b.slug).not.toBe(a.slug);
    expect(b.slug.startsWith("same-title-")).toBe(true);

    const cRes = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          title: "No Slug Title",
          slug: "",
          content: "Body",
        }),
      }),
    );
    expect(cRes.status).toBe(201);
    const c = (await cRes.json()) as { id: string; slug: string | null };
    expect(c.slug).toBeNull();

    const delBySlugRes = await app.handle(
      new Request(`http://localhost:3001/api/posts/${b.slug}`, {
        method: "DELETE",
        headers: { Cookie: sessionCookie },
      }),
    );
    expect(delBySlugRes.status).toBe(200);
  });

  test("rejects PATCH and DELETE from non-owner with 403", async () => {
    const createRes = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({ title: "Owner Post", content: "Secret" }),
      }),
    );
    const created = (await createRes.json()) as { id: string };

    const now = new Date();
    const otherId = crypto.randomUUID();
    const otherToken = crypto.randomUUID().replaceAll("-", "");
    await db.insert(userTable).values({
      id: otherId,
      name: "Other User",
      email: "other@example.com",
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(sessionTable).values({
      id: crypto.randomUUID(),
      userId: otherId,
      token: otherToken,
      expiresAt: new Date(Date.now() + 3600_000),
      createdAt: now,
      updatedAt: now,
    });
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(process.env.BETTER_AUTH_SECRET!),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sigBuf = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(otherToken),
    );
    const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
    const otherCookie = `better-auth.session_token=${encodeURIComponent(`${otherToken}.${sigB64}`)}`;

    const patchRes = await app.handle(
      new Request(`http://localhost:3001/api/posts/${created.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: otherCookie },
        body: JSON.stringify({ title: "Hijacked" }),
      }),
    );
    expect(patchRes.status).toBe(403);

    const delRes = await app.handle(
      new Request(`http://localhost:3001/api/posts/${created.id}`, {
        method: "DELETE",
        headers: { Cookie: otherCookie },
      }),
    );
    expect(delRes.status).toBe(403);
  });

  test("rate limits passkey-signup-init per IP", async () => {
    const ip = "203.0.113.42";
    let lastStatus = 0;
    for (let i = 0; i < 6; i++) {
      const res = await app.handle(
        new Request("http://localhost:3001/api/auth/passkey-signup-init", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Real-IP": ip,
          },
          body: JSON.stringify({
            name: `User ${i}`,
            email: `ratelimit-${i}@example.com`,
          }),
        }),
      );
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });

  test("GET /api/og renders default and post PNG cards with ETag caching", async () => {
    const defaultRes = await app.handle(
      new Request("http://localhost:3001/api/og/default.png"),
    );
    expect(defaultRes.status).toBe(200);
    expect(defaultRes.headers.get("content-type")).toBe("image/png");
    const defaultEtag = defaultRes.headers.get("etag");
    expect(defaultEtag).toBeTruthy();
    const defaultBytes = new Uint8Array(await defaultRes.arrayBuffer());
    expect(defaultBytes[0]).toBe(0x89);
    expect(defaultBytes[1]).toBe(0x50);
    expect(defaultBytes[2]).toBe(0x4e);
    expect(defaultBytes[3]).toBe(0x47);

    const notModifiedRes = await app.handle(
      new Request("http://localhost:3001/api/og/default.png", {
        headers: { "If-None-Match": defaultEtag! },
      }),
    );
    expect(notModifiedRes.status).toBe(304);

    const createRes = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          title: "Dynamic OpenGraph Cards with Satori",
          content: "Fast PNG cards rendered on demand and cached on disk.",
        }),
      }),
    );
    const created = (await createRes.json()) as { slug: string };

    const postOgRes = await app.handle(
      new Request(`http://localhost:3001/api/og/${created.slug}.png`),
    );
    expect(postOgRes.status).toBe(200);
    expect(postOgRes.headers.get("content-type")).toBe("image/png");
    const postBytes = new Uint8Array(await postOgRes.arrayBuffer());
    expect(postBytes[0]).toBe(0x89);
    expect(postBytes[1]).toBe(0x50);
    expect(postBytes[2]).toBe(0x4e);
    expect(postBytes[3]).toBe(0x47);

    const missingRes = await app.handle(
      new Request("http://localhost:3001/api/og/does-not-exist.png"),
    );
    expect(missingRes.status).toBe(404);
  }, 15_000);

  test("GET /api/metrics returns Prometheus counters and sets X-Request-Id", async () => {
    const res = await app.handle(
      new Request("http://localhost:3001/api/metrics"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(res.headers.get("x-request-id")).toBeTruthy();
    const body = await res.text();
    expect(body).toContain("# TYPE http_requests_total counter");
    expect(body).toContain("md_to_web_posts_total ");
    expect(body).toContain("process_memory_rss_bytes ");
  });

  test("API keys support Bearer auth, scope enforcement, and revocation", async () => {
    const createWriteRes = await app.handle(
      new Request("http://localhost:3001/api/api-keys", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          name: "Agent Write Key",
          scope: "write",
          expiresIn: "30d",
        }),
      }),
    );
    expect(createWriteRes.status).toBe(201);
    const writeKey = (await createWriteRes.json()) as {
      id: string;
      key: string;
      keyPrefix: string;
      scope: string;
    };
    expect(writeKey.key.startsWith("mdw_")).toBe(true);
    expect(writeKey.scope).toBe("write");

    const listRes = await app.handle(
      new Request("http://localhost:3001/api/api-keys", {
        headers: { Cookie: sessionCookie },
      }),
    );
    expect(listRes.status).toBe(200);
    const listed = (await listRes.json()) as Array<Record<string, unknown>>;
    expect(listed.some((k) => k.id === writeKey.id)).toBe(true);
    expect(JSON.stringify(listed)).not.toContain("keyHash");

    // API key cannot mint new API keys (sessionAuth required).
    const mintAttempt = await app.handle(
      new Request("http://localhost:3001/api/api-keys", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${writeKey.key}`,
        },
        body: JSON.stringify({ name: "Escalated", scope: "write" }),
      }),
    );
    expect(mintAttempt.status).toBe(401);

    // Write key can publish a post with TTL.
    const postRes = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${writeKey.key}`,
        },
        body: JSON.stringify({
          title: "Agent Published",
          content: "Published via API key.",
          ttl: "24h",
        }),
      }),
    );
    expect(postRes.status).toBe(201);
    const published = (await postRes.json()) as {
      id: string;
      slug: string;
      expiresAt: string | null;
    };
    expect(published.expiresAt).toBeTruthy();

    // Read-only key cannot publish.
    const createReadRes = await app.handle(
      new Request("http://localhost:3001/api/api-keys", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          name: "Agent Read Key",
          scope: "read",
          expiresIn: "never",
        }),
      }),
    );
    const readKey = (await createReadRes.json()) as { key: string };
    const forbiddenWrite = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${readKey.key}`,
        },
        body: JSON.stringify({ content: "Should fail" }),
      }),
    );
    expect(forbiddenWrite.status).toBe(403);

    // Track views (ignore bot, record real referrer).
    await app.handle(
      new Request(`http://localhost:3001/api/posts/${published.slug}?track=1`, {
        headers: {
          "x-page-referrer": "https://news.ycombinator.com/item?id=1",
          "x-page-user-agent": "Mozilla/5.0",
        },
      }),
    );
    await app.handle(
      new Request(`http://localhost:3001/api/posts/${published.slug}?track=1`, {
        headers: {
          "x-page-user-agent": "Discordbot/2.0",
        },
      }),
    );

    const analyticsRes = await app.handle(
      new Request("http://localhost:3001/api/analytics", {
        headers: { Authorization: `Bearer ${readKey.key}` },
      }),
    );
    expect(analyticsRes.status).toBe(200);
    const analytics = (await analyticsRes.json()) as {
      totalViews: number;
      daily: Array<{ day: string; views: number }>;
      topReferrers: Array<{ referrer: string; views: number }>;
    };
    expect(analytics.totalViews).toBeGreaterThanOrEqual(1);
    expect(analytics.daily.length).toBe(14);
    expect(
      analytics.topReferrers.some((r) => r.referrer === "news.ycombinator.com"),
    ).toBe(true);

    // Revoke write key and confirm it is rejected.
    const revokeRes = await app.handle(
      new Request(`http://localhost:3001/api/api-keys/${writeKey.id}`, {
        method: "DELETE",
        headers: { Cookie: sessionCookie },
      }),
    );
    expect(revokeRes.status).toBe(200);
    const afterRevoke = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        headers: { Authorization: `Bearer ${writeKey.key}` },
      }),
    );
    expect(afterRevoke.status).toBe(401);
  });

  test("expired TTL posts return 404 on post and OG endpoints", async () => {
    const { eq } = await import("drizzle-orm");
    const { post: postTable } = await import("./db/schema.ts");
    const createRes = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          title: "Ephemeral Note",
          content: "Gone soon.",
          ttl: "24h",
        }),
      }),
    );
    const created = (await createRes.json()) as { id: string; slug: string };
    await db
      .update(postTable)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(postTable.id, created.id));

    const getRes = await app.handle(
      new Request(`http://localhost:3001/api/posts/${created.slug}`),
    );
    expect(getRes.status).toBe(404);

    const ogRes = await app.handle(
      new Request(`http://localhost:3001/api/og/${created.slug}.png`),
    );
    expect(ogRes.status).toBe(404);

    const listRes = await app.handle(
      new Request("http://localhost:3001/api/posts", {
        headers: { Cookie: sessionCookie },
      }),
    );
    expect(listRes.status).toBe(200);
    const listed = (await listRes.json()) as Array<{ id: string }>;
    expect(listed.some((p) => p.id === created.id)).toBe(false);
  });
});
