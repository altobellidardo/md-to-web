import { Database } from "bun:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { env } from "../env.ts";
import * as schema from "./schema.ts";

if (env.databasePath !== ":memory:") {
  const dir = dirname(resolve(env.databasePath));
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

export const sqlite = new Database(env.databasePath, { create: true });
sqlite.exec("PRAGMA journal_mode = WAL;");
sqlite.exec("PRAGMA foreign_keys = ON;");
sqlite.exec("PRAGMA busy_timeout = 5000;");

// Idempotent schema bootstrap so self-hosters need zero manual migration steps.
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS "user" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL UNIQUE,
    "emailVerified" INTEGER NOT NULL DEFAULT 0,
    "image" TEXT,
    "createdAt" INTEGER NOT NULL,
    "updatedAt" INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS "session" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "expiresAt" INTEGER NOT NULL,
    "token" TEXT NOT NULL UNIQUE,
    "createdAt" INTEGER NOT NULL,
    "updatedAt" INTEGER NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS "account" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" INTEGER,
    "refreshTokenExpiresAt" INTEGER,
    "scope" TEXT,
    "password" TEXT,
    "createdAt" INTEGER NOT NULL,
    "updatedAt" INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS "verification" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" INTEGER NOT NULL,
    "createdAt" INTEGER,
    "updatedAt" INTEGER
  );

  CREATE TABLE IF NOT EXISTS "passkey" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "name" TEXT,
    "publicKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "credentialID" TEXT NOT NULL,
    "counter" INTEGER NOT NULL,
    "deviceType" TEXT NOT NULL,
    "backedUp" INTEGER NOT NULL,
    "transports" TEXT,
    "createdAt" INTEGER,
    "aaguid" TEXT
  );

  CREATE TABLE IF NOT EXISTS "post" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "slug" TEXT UNIQUE,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "expiresAt" INTEGER,
    "createdAt" INTEGER NOT NULL,
    "updatedAt" INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS "api_key" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
    "name" TEXT NOT NULL,
    "keyPrefix" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL UNIQUE,
    "scope" TEXT NOT NULL DEFAULT 'write',
    "expiresAt" INTEGER,
    "lastUsedAt" INTEGER,
    "createdAt" INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS "post_view" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "postId" TEXT NOT NULL REFERENCES "post"("id") ON DELETE CASCADE,
    "day" TEXT NOT NULL,
    "referrer" TEXT,
    "createdAt" INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS "idx_post_userId" ON "post"("userId");
  CREATE INDEX IF NOT EXISTS "idx_session_userId" ON "session"("userId");
  CREATE INDEX IF NOT EXISTS "idx_passkey_userId" ON "passkey"("userId");
  CREATE INDEX IF NOT EXISTS "idx_passkey_credentialID" ON "passkey"("credentialID");
  CREATE INDEX IF NOT EXISTS "idx_api_key_userId" ON "api_key"("userId");
  CREATE INDEX IF NOT EXISTS "idx_post_view_post_day" ON "post_view"("postId", "day");
`);

// Safe additive migrations for existing SQLite databases.
const postColumns = sqlite.query('PRAGMA table_info("post")').all() as Array<{
  name: string;
}>;
if (!postColumns.some((c) => c.name === "slug")) {
  sqlite.exec('ALTER TABLE "post" ADD COLUMN "slug" TEXT;');
  sqlite.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS "idx_post_slug" ON "post"("slug");',
  );
}
if (!postColumns.some((c) => c.name === "expiresAt")) {
  sqlite.exec('ALTER TABLE "post" ADD COLUMN "expiresAt" INTEGER;');
}

export const db = drizzle(sqlite, { schema });
