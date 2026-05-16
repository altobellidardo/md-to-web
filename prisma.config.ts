import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  engine: 'js',
  experimental: {
    studio: true
  },
  datasource: {
    url: process.env.TURSO_DATABASE_URL || 'file:./prisma/dev.db'
  },
  studio: {
    adapter: async () => {
      const { PrismaLibSQL } = await import('@prisma/adapter-libsql')
      const { createClient } = await import('@libsql/client')

      const libsql = createClient({
        url: process.env.TURSO_DATABASE_URL || 'file:./prisma/dev.db',
        authToken: process.env.TURSO_AUTH_TOKEN
      })
      return new PrismaLibSQL(libsql)
    }
  }
})
