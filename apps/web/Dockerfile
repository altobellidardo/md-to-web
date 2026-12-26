FROM oven/bun:1.5.0-alpine AS builder
WORKDIR /app

ARG PUBLIC_API_URL=""
ENV PUBLIC_API_URL=$PUBLIC_API_URL

COPY package.json bun.lock tsconfig.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY apps/cli/package.json ./apps/cli/
RUN bun install --frozen-lockfile

COPY apps/api/src ./apps/api/src
COPY apps/web ./apps/web
RUN bun run --cwd apps/web build

FROM oven/bun:1.5.0-alpine AS prod-deps
WORKDIR /app

COPY package.json bun.lock tsconfig.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY apps/cli/package.json ./apps/cli/
RUN bun install --frozen-lockfile --production

FROM oven/bun:1.5.0-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4321

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=builder /app/apps/web/dist ./apps/web/dist
COPY --from=builder /app/apps/web/package.json ./apps/web/package.json

USER bun
EXPOSE 4321
CMD ["bun", "apps/web/dist/server/entry.mjs"]
