function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. Set it in your .env file (see .env.example).`,
    );
  }
  return value;
}

const nodeEnv = process.env.NODE_ENV ?? "development";
const rawPort = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(rawPort) || rawPort <= 0 || rawPort > 65535) {
  throw new Error(`Invalid PORT environment variable: ${process.env.PORT}`);
}

const betterAuthSecret =
  process.env.BETTER_AUTH_SECRET?.trim() ||
  (nodeEnv === "production"
    ? requireEnv("BETTER_AUTH_SECRET")
    : "dev-only-secret-change-in-production-min-32-chars");

if (nodeEnv === "production" && betterAuthSecret.length < 32) {
  throw new Error(
    "BETTER_AUTH_SECRET must be at least 32 characters in production.",
  );
}

export const env = {
  port: rawPort,
  databasePath: requireEnv("DATABASE_PATH"),
  betterAuthUrl: process.env.BETTER_AUTH_URL?.trim() || "http://localhost:3001",
  betterAuthSecret,
  frontendUrl: process.env.FRONTEND_URL?.trim() || "http://localhost:4321",
  allowSignup: process.env.ALLOW_SIGNUP?.trim().toLowerCase() !== "false",
  nodeEnv,
};

export const allowedOrigins = Array.from(
  new Set(
    [env.frontendUrl, env.betterAuthUrl].map((u) => u.replace(/\/+$/, "")),
  ),
);
