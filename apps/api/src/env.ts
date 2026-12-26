function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. Set it in your .env file (see .env.example).`,
    );
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 3001),
  databasePath: requireEnv("DATABASE_PATH"),
  betterAuthUrl: process.env.BETTER_AUTH_URL?.trim() || "http://localhost:3001",
  betterAuthSecret:
    process.env.BETTER_AUTH_SECRET?.trim() ||
    (process.env.NODE_ENV === "production"
      ? requireEnv("BETTER_AUTH_SECRET")
      : "dev-only-secret-change-in-production-min-32-chars"),
  frontendUrl: process.env.FRONTEND_URL?.trim() || "http://localhost:4321",
  allowSignup: process.env.ALLOW_SIGNUP?.trim().toLowerCase() !== "false",
  nodeEnv: process.env.NODE_ENV ?? "development",
};

export const allowedOrigins = Array.from(
  new Set(
    [env.frontendUrl, env.betterAuthUrl].map((u) => u.replace(/\/+$/, "")),
  ),
);
