import { Elysia, t } from "elysia";
import { swagger } from "@elysiajs/swagger";
import { cors } from "@elysiajs/cors";
import prisma from "../../../lib/prisma";
import { auth } from "../../../lib/auth";

export const dynamic = "force-dynamic";

// Simple in-memory rate limit store
const rateLimitMap = new Map<string, number[]>();

const app = new Elysia()
  .use(swagger())
  .use(cors({
    origin: true, // Allow all origins (standard for local dev/demo)
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"]
  }))
  .mount(auth.handler)
  .macro({
    auth: {
      async resolve({ request: { headers }, set }) {
        const session = await auth.api.getSession({ headers });

        if (!session) {
          set.status = 401;
          return { error: "Unauthorized" };
        }

        return {
          user: session.user,
          session: session.session,
        };
      },
    },
  })
  .get("/api/status", () => ({ status: "operational", version: "0.1.0" }))
  .get("/api/posts/:id", async ({ params: { id }, set }) => {
    const post = await prisma.post.findUnique({
      where: { id },
    });

    if (!post) {
      set.status = 404;
      return { error: "Post not found" };
    }

    return post;
  })
  .get(
    "/api/posts",
    async ({ user }) => {
      const posts = await prisma.post.findMany({
        where: {
          userId: user.id,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return posts;
    },
    {
      auth: true,
    }
  )
  .derive(({ request }) => {
    return {
      ip: request.headers.get("x-forwarded-for") || "unknown",
    };
  })
  .post(
    "/api/posts",
    async ({ body, ip, set, user }) => {
      // Simple In-memory Rate Limiting
      const now = Date.now();
      const identifier = user.id || ip;
      const lastRequest = rateLimitMap.get(identifier) || [];
      
      const recentRequests = lastRequest.filter(time => now - time < 60000);
      
      if (recentRequests.length >= 5) {
        set.status = 429;
        return { error: "Too many requests. Please wait a minute." };
      }

      recentRequests.push(now);
      rateLimitMap.set(identifier, recentRequests);

      const { content } = body as { content: string };
      const post = await prisma.post.create({
        data: {
          content,
          userId: user.id,
        },
      });

      return post;
    },
    {
      auth: true,
      body: t.Object({
        content: t.String({
          minLength: 1,
          maxLength: 100000,
        }),
      }),
    }
  )
  .delete(
    "/api/posts/:id",
    async ({ params: { id }, user, set }) => {
      // First verify ownership
      const post = await prisma.post.findUnique({
        where: { id },
      });

      if (!post) {
        set.status = 404;
        return { error: "Post not found" };
      }

      if (post.userId !== user.id) {
        set.status = 403;
        return { error: "Unauthorized: You don't own this post" };
      }

      await prisma.post.delete({
        where: { id },
      });

      return { success: true };
    },
    {
      auth: true,
    }
  );

// Add fallback route after initialization to avoid circular type reference
app.all("*", ({ request }) => {
  return {
    error: "Route not found in Elysia",
    url: request.url,
    method: request.method,
    path: new URL(request.url).pathname,
    registeredRoutes: app.routes.map(r => `${r.method} ${r.path}`)
  }
});

export type App = typeof app;

export const GET = app.fetch;
export const POST = app.fetch;
export const PUT = app.fetch;
export const PATCH = app.fetch;
export const DELETE = app.fetch;
