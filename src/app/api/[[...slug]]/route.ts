import { cors } from '@elysiajs/cors'
import { swagger } from '@elysiajs/swagger'
import { Elysia, t } from 'elysia'
import { auth } from '../../../lib/auth'
import prisma from '../../../lib/prisma'

export const dynamic = 'force-dynamic'

// Simple in-memory rate limit store
const rateLimitMap = new Map<string, number[]>()

// In-memory store for CLI device flow
const cliAuthMap = new Map<
  string,
  { token: string | null; expiresAt: number }
>()

const app = new Elysia()
  .use(swagger())
  .use(
    cors({
      origin: true,
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization']
    })
  )
  .mount(auth.handler)
  .macro({
    auth: {
      async resolve({ request: { headers }, set }) {
        const session = await auth.api.getSession({ headers })

        if (!session) {
          set.status = 401
          return { error: 'Unauthorized' }
        }

        return {
          user: session.user,
          session: session.session
        }
      }
    }
  })
  .get('/api/status', () => ({ status: 'operational', version: '0.1.0' }))
  .post('/api/cli-auth/init', () => {
    const code = crypto.randomUUID()
    // Expires in 5 minutes
    cliAuthMap.set(code, { token: null, expiresAt: Date.now() + 5 * 60 * 1000 })
    return { code }
  })
  .get(
    '/api/cli-auth/poll',
    ({ query: { code }, set }) => {
      if (!code) {
        set.status = 400
        return { error: 'Code is required' }
      }

      const data = cliAuthMap.get(code)
      if (!data) {
        set.status = 404
        return { error: 'Code not found or expired' }
      }

      if (Date.now() > data.expiresAt) {
        cliAuthMap.delete(code)
        set.status = 404
        return { error: 'Code expired' }
      }

      if (data.token) {
        // Code is authorized
        cliAuthMap.delete(code) // Clean up
        return { status: 'authorized', token: data.token }
      }

      return { status: 'pending' }
    },
    {
      query: t.Object({
        code: t.String()
      })
    }
  )
  .post(
    '/api/cli-auth/confirm',
    async ({ body: { code }, session, set }) => {
      const data = cliAuthMap.get(code)

      if (!data) {
        set.status = 404
        return { error: 'Code not found or expired' }
      }

      if (Date.now() > data.expiresAt) {
        cliAuthMap.delete(code)
        set.status = 404
        return { error: 'Code expired' }
      }

      // Link the actual session token to the device code
      cliAuthMap.set(code, { ...data, token: (session as any).session.token })

      return { success: true }
    },
    {
      auth: true,
      body: t.Object({
        code: t.String()
      })
    }
  )
  .get('/api/posts/:id', async ({ params: { id }, set }) => {
    const post = await prisma.post.findUnique({
      where: { id }
    })

    if (!post) {
      set.status = 404
      return { error: 'Post not found' }
    }

    return post
  })
  .get(
    '/api/posts',
    async ({ user }) => {
      const posts = await prisma.post.findMany({
        where: {
          userId: (user as any).id
        },
        orderBy: {
          createdAt: 'desc'
        }
      })

      return posts
    },
    {
      auth: true
    }
  )
  .derive(({ request }) => {
    return {
      ip: request.headers.get('x-forwarded-for') || 'unknown'
    }
  })
  .post(
    '/api/posts',
    async ({ body, ip, set, user }) => {
      // Simple In-memory Rate Limiting
      const now = Date.now()
      const identifier = (user as any).id || ip
      const lastRequest = rateLimitMap.get(identifier) || []

      const recentRequests = lastRequest.filter((time) => now - time < 60000)

      if (recentRequests.length >= 5) {
        set.status = 429
        return { error: 'Too many requests. Please wait a minute.' }
      }

      recentRequests.push(now)
      rateLimitMap.set(identifier, recentRequests)

      const { content, title } = body as { content: string; title?: string }
      const post = await prisma.post.create({
        data: {
          content,
          title: title || null,
          userId: (user as any).id
        }
      })

      return post
    },
    {
      auth: true,
      body: t.Object({
        content: t.String({
          minLength: 1,
          maxLength: 100000
        }),
        title: t.Optional(
          t.String({
            maxLength: 100
          })
        )
      })
    }
  )
  .delete(
    '/api/posts/:id',
    async ({ params: { id }, user, set }) => {
      // First verify ownership
      const post = await prisma.post.findUnique({
        where: { id }
      })

      if (!post) {
        set.status = 404
        return { error: 'Post not found' }
      }

      if (post.userId !== (user as any).id) {
        set.status = 403
        return { error: "Unauthorized: You don't own this post" }
      }

      await prisma.post.delete({
        where: { id }
      })

      return { success: true }
    },
    {
      auth: true
    }
  )

// Add fallback route after initialization to avoid circular type reference
app.all('*', ({ request }) => {
  return {
    error: 'Route not found in Elysia',
    url: request.url,
    method: request.method,
    path: new URL(request.url).pathname,
    registeredRoutes: app.routes.map((r) => `${r.method} ${r.path}`)
  }
})

export type App = typeof app

export const GET = app.fetch
export const POST = app.fetch
export const PUT = app.fetch
export const PATCH = app.fetch
export const DELETE = app.fetch
