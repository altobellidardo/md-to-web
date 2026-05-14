import { Elysia, t } from "elysia";
import { swagger } from "@elysiajs/swagger";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

const app = new Elysia()
  .use(swagger())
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
  .post(
    "/api/posts",
    async ({ body }) => {
      const post = await prisma.post.create({
        data: {
          content: body.content,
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
