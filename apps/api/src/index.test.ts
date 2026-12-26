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
});
