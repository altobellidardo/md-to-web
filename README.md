# md to web

Publish Markdown files to clean, standalone web pages from your browser or CLI. Passwordless with **Passkeys** (WebAuthn), self-hostable on any VPS with one command.

## Stack

- **Monorepo:** Bun workspaces (`apps/*`)
- **API (`apps/api`):** Elysia + Drizzle ORM + `bun:sqlite` (WAL mode, auto-initialized schema) + Better Auth (Passkey-only)
- **Web (`apps/web`):** Astro 7.5 + React 19 islands + Tailwind CSS v4 + shadcn/ui + Sonner
- **CLI (`apps/cli`):** Commander + `@clack/prompts` + Eden Treaty (`--json` and non-interactive flags)
- **Tooling:** Native `bun fmt`, `bun lint`, `bun check`, and `bun test`
- **Self-hosting:** Docker Compose + Caddy (automatic HTTPS, single domain, zero CORS friction) + GHCR CI/CD

## Authentication (Passkey-only)

No passwords, no email server, no SMTP configuration.

- Sign up with name + email and register a device passkey (Windows Hello, Touch ID, Face ID, Bitwarden, 1Password).
- Manage and add backup passkeys at `/user`.
- **`ALLOW_SIGNUP=false` (default in Docker Compose):** allows **only the very first user** to sign up; once 1 account exists, public registration closes automatically. Set `ALLOW_SIGNUP=true` for open instances.

## Local Development

```bash
bun install
cp .env.example .env

# Start API (http://localhost:3001)
bun run dev:api

# Start Web (http://localhost:4321)
bun run dev:web
```

`DATABASE_PATH` is required (there is no silent fallback).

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

Set in `.env`:

```env
DOMAIN=altobelli.qzz.io
BETTER_AUTH_SECRET=<output of: openssl rand -base64 32>
ALLOW_SIGNUP=false

# Recommended on 1 GB RAM VPS instances (skip building on the VM):
API_IMAGE=ghcr.io/<owner>/<repo>-api:latest
WEB_IMAGE=ghcr.io/<owner>/<repo>-web:latest
```

Start with pre-built images from GitHub Actions (`ghcr.io`):

```bash
docker compose pull && docker compose up -d
```

Or build locally on the VPS:

```bash
docker compose up -d --build
```

### Automated SQLite Backups (cron)

Use [scripts/backup-sqlite.sh](scripts/backup-sqlite.sh) for consistent daily snapshots (`VACUUM INTO` + `gzip`, keeps 7 days):

```bash
chmod +x /opt/md-to-web/scripts/backup-sqlite.sh
crontab -e
# Add:
30 3 * * * /opt/md-to-web/scripts/backup-sqlite.sh >> /var/log/md-to-web-backup.log 2>&1
```

### VPS Hardening

Run [scripts/harden-vps.sh](scripts/harden-vps.sh) once on a fresh Ubuntu VPS (after confirming SSH key login works):

```bash
sudo bash /opt/md-to-web/scripts/harden-vps.sh
```

Configures key-only SSH (no root/password login), `ufw` (`22`, `80`, `443`), `fail2ban` (`sshd` jail), `unattended-upgrades`, and Docker log rotation (`10m` × `3`).

## CLI Usage

```bash
bun run cli -- config --url https://altobelli.qzz.io
bun run cli -- status
bun run cli -- login
bun run cli -- deploy README.md --title "My Notes"
bun run cli -- update <post-id> README.md
bun run cli -- list
bun run cli -- delete <post-id> --yes
```

All commands (except `login`) support `--json`. Run `bun run cli -- --help` for full details.

## Roadmap

### 1. Observability (SRE / Operations)

- Structured JSON logs in `apps/api` (`request_id`, route, `status`, `duration_ms`)
- **Uptime Kuma** on the VPS monitoring `altobelli.qzz.io` and `/api/health` with Telegram/Discord alerts
- _(Optional)_ Prometheus-compatible `/metrics` endpoint (requests, 4xx/5xx, latency, posts created)

### 2. Automated Testing & Restore Drill

- Integration tests in GitHub Actions with temporary SQLite (`create → read by slug → edit → unauthenticated 401 → delete`)
- `scripts/restore-test.sh` restoring a `VACUUM INTO` backup into a temp DB and running `PRAGMA integrity_check;`

### 3. AI Engineering / Agentic Tooling

- Revocable **API keys** in `/user` (SHA-256 hashed, optional expiration, minimal read/write scope)
- Official portable **`SKILL.md`** for Claude Code, Codex, and Antigravity using the CLI `--json` output
- _(Optional)_ Ephemeral **TTL links** (`24h / 7d / never`) with automatic cleanup

### 4. HTTP Caching & Minimal Analytics

- `ETag` + `Cache-Control` (`304 Not Modified`) on `/post/:slug`
- Cookie-free visit tracking table (slug, date, referrer, indexed in SQLite) with a simple chart in `/dashboard`

### Infra Backlog

- Stricter **CSP** (replace `'unsafe-inline'` in `script-src` with hashes/nonces)
- **OpenTofu / Terraform** (`infra/`) to reproduce the Azure VM as code
- **Trivy** image scanning in CI and offsite SQLite backups to Cloudflare R2

## License

MIT
