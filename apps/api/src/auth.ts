import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { db } from "./db/index.ts";
import * as schema from "./db/schema.ts";
import { allowedOrigins, env } from "./env.ts";
import { consumePendingSignup, getPendingSignup } from "./signup-store.ts";
import { isSignupAllowed } from "./signup-policy.ts";

const frontendOrigin = env.frontendUrl.replace(/\/+$/, "");
const rpID = new URL(frontendOrigin).hostname;

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema,
  }),
  secret: env.betterAuthSecret,
  baseURL: env.betterAuthUrl,
  trustedOrigins: allowedOrigins,
  plugins: [
    passkey({
      rpID,
      rpName: "md to web",
      origin: allowedOrigins,
      registration: {
        requireSession: false,
        resolveUser: async ({ context }) => {
          if (!(await isSignupAllowed())) {
            throw new Error("Registration is disabled on this instance");
          }
          if (typeof context !== "string" || !context) {
            throw new Error("Missing registration context token");
          }
          const pending = getPendingSignup(context);
          if (!pending) {
            throw new Error("Registration token expired or invalid");
          }

          const [existing] = await db
            .select()
            .from(schema.user)
            .where(eq(schema.user.email, pending.email))
            .limit(1);

          if (existing) {
            // Check if this user already has a passkey; if so, reject takeover.
            const [existingPasskey] = await db
              .select({ id: schema.passkey.id })
              .from(schema.passkey)
              .where(eq(schema.passkey.userId, existing.id))
              .limit(1);
            if (existingPasskey) {
              consumePendingSignup(context);
              throw new Error("Account already has a passkey registered");
            }
            return { id: existing.id, name: existing.name };
          }

          const now = new Date();
          const [created] = await db
            .insert(schema.user)
            .values({
              id: crypto.randomUUID(),
              name: pending.name,
              email: pending.email,
              emailVerified: false,
              createdAt: now,
              updatedAt: now,
            })
            .returning();

          if (!created) {
            throw new Error("Failed to create user");
          }

          consumePendingSignup(context);
          return { id: created.id, name: created.name };
        },
      },
    }),
  ],
});
