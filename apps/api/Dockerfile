FROM oven/bun:1.5.0-alpine AS base
WORKDIR /app

COPY package.json bun.lock tsconfig.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY apps/cli/package.json ./apps/cli/
RUN bun install --frozen-lockfile --production

COPY apps/api/src ./apps/api/src
COPY apps/api/tsconfig.json ./apps/api/tsconfig.json

RUN mkdir -p /data && chown -R bun:bun /data /app

ENV NODE_ENV=production
ENV PORT=3001
ENV DATABASE_PATH=/data/md-to-web.db

USER bun
VOLUME ["/data"]
EXPOSE 3001

CMD ["bun", "apps/api/src/index.ts"]
