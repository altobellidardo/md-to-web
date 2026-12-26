import { count } from "drizzle-orm";
import { db } from "./db/index.ts";
import { user as userTable } from "./db/schema.ts";
import { env } from "./env.ts";

export async function isSignupAllowed(): Promise<boolean> {
  if (env.allowSignup) return true;
  const [row] = await db.select({ value: count() }).from(userTable);
  return (row?.value ?? 0) === 0;
}
