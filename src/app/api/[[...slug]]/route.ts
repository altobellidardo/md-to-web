import { Elysia, t } from "elysia";
import { swagger } from "@elysiajs/swagger";
import prisma from "../../../lib/prisma";

export const dynamic = "force-dynamic";

// Simple in-memory rate limit store
const rateLimitMap = new Map<string, number[]>();

const app = new Elysia()
  .use(swagger())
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
    async ({ query }) => {
      const posts = await prisma.post.findMany({
        where: {
          clientId: query.clientId,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return posts;
    },
    {
      query: t.Object({
        clientId: t.String(),
      }),
    }
  )
  .derive(({ request }) => {
    return {
      ip: request.headers.get("x-forwarded-for") || "unknown",
    };
  })
  .post(
    "/api/posts",
    async ({ body, ip, set }) => {
      // Simple In-memory Rate Limiting
      // In a real production edge environment, this would use Redis/Upstash
      const now = Date.now();
      const identifier = (body as any).clientId || ip;
      const lastRequest = rateLimitMap.get(identifier) || [];
      
      // Filter requests from the last minute
      const recentRequests = lastRequest.filter(time => now - time < 60000);
      
      if (recentRequests.length >= 5) {
        set.status = 429;
        return { error: "Too many requests. Please wait a minute." };
      }

      recentRequests.push(now);
      rateLimitMap.set(identifier, recentRequests);

      const { content, clientId } = body as { content: string; clientId?: string };
      const post = await prisma.post.create({
        data: {
          content,
          clientId,
        },
      });

      return post;
    },
    {
      body: t.Object({
        content: t.String({
          minLength: 1,
          maxLength: 100000,
        }),
        clientId: t.Optional(t.String()),
      }),
    }
  )
  .delete(
    "/api/posts/:id",
    async ({ params: { id }, query, set }) => {
      // First verify ownership
      const post = await prisma.post.findUnique({
        where: { id },
      });

      if (!post) {
        set.status = 404;
        return { error: "Post not found" };
      }

      if (post.clientId !== query.clientId) {
        set.status = 403;
        return { error: "Unauthorized: You don't own this post" };
      }

      await prisma.post.delete({
        where: { id },
      });

      return { success: true };
    },
    {
      query: t.Object({
        clientId: t.String(),
      }),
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
