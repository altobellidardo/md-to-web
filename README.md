# md to web

Publish Markdown files to clean, shareable web pages from your browser, CLI, or AI agent. Self-hostable on any VPS with one command.

## Stack

- **Monorepo:** Bun workspaces (`apps/*`)
- **API (`apps/api`):** Elysia + Drizzle ORM + `bun:sqlite` (WAL mode, auto-initialized schema) + Better Auth
- **Web (`apps/web`):** Astro 5 + React 19 islands + Tailwind CSS v4 + shadcn/ui + Sonner
- **CLI (`apps/cli`):** Commander + `@clack/prompts` + Eden Treaty (`--json` and non-interactive flags)
- **Tooling:** Native `bun fmt`, `bun lint`, `bun check`, and `bun test`
- **Self-hosting:** Docker Compose + Caddy (automatic HTTPS, single domain, zero CORS friction)

## Structure

```text
md-to-web/
├── apps/
│   ├── api/              # Elysia API, Drizzle + bun:sqlite, Better Auth
│   ├── web/              # Astro SSR frontend + React islands
│   └── cli/              # Terminal client (deploy, update, list, delete, login, config)
├── skills/
│   └── md-to-web/
│       └── SKILL.md      # Agent skill instructions for using the CLI
├── docker-compose.yml    # api + web + caddy + persistent SQLite volume
├── Caddyfile             # /api/* -> api:3001, /* -> web:4321
└── .env.example
```

## Local Development

```bash
bun install
cp .env.example .env

# Start API (http://localhost:3001)
bun run dev:api

# Start Web (http://localhost:4321)
bun run dev:web
```

`DATABASE_PATH` is required (there is no silent fallback). `.env.example` sets `DATABASE_PATH=./data/md-to-web.db` for local development.

### Verification

```bash
bun run verify   # bun fmt --check && bun lint && bun run check && bun test
bun run build    # Production Astro build
```

## Self-Hosting (VPS with Docker Compose)

```bash
git clone <your-repo-url> md-to-web
cd md-to-web
cp .env.example .env
```

Set these values in `.env`:

```env
DOMAIN=md.yourdomain.com
BETTER_AUTH_SECRET=<output of: openssl rand -base64 32>
```

Then start everything (Caddy automatically provisions HTTPS):

```bash
docker compose up -d --build
```

SQLite data is stored persistently in the `sqlite_data` Docker volume at `/data/md-to-web.db`.

## CLI Usage

```bash
# Point to your instance (same origin when served behind Caddy)
bun run cli -- config --url https://md.yourdomain.com

# Check server health
bun run cli -- status

# Authenticate via browser device flow
bun run cli -- login

# Publish, update, list, delete
bun run cli -- deploy README.md --title "My Notes"
bun run cli -- update <post-id> README.md
bun run cli -- list
bun run cli -- delete <post-id> --yes
```

All commands (except `login`) support `--json` for scripts and AI agents. See [skills/md-to-web/SKILL.md](skills/md-to-web/SKILL.md) for the agent skill.

## License

MIT
