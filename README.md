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

Download the single ~80 KB bundle for [Bun](https://bun.sh) from [GitHub Releases](https://github.com/altobellidardo/md-to-web/releases/tag/cli-latest):

```bash
# macOS / Linux
curl -fsSL https://github.com/altobellidardo/md-to-web/releases/download/cli-latest/md-to-web.js -o /usr/local/bin/md-to-web && chmod +x /usr/local/bin/md-to-web

# Windows (PowerShell)
irm https://github.com/altobellidardo/md-to-web/releases/download/cli-latest/md-to-web.js -OutFile md-to-web.js
```

Run directly (or with `bun run cli -- ...` from the repo):

```bash
md-to-web config --url https://altobelli.qzz.io
md-to-web status
md-to-web login
md-to-web deploy README.md --title "My Notes" --slug my-notes --ttl 7d
md-to-web update <post-id-or-slug> README.md
md-to-web list
md-to-web delete <post-id-or-slug> --yes
```

For headless scripts, CI/CD, and AI agents (see [SKILL.md](./SKILL.md)), create a revocable API key in `/user` and pass:

```bash
MD_TO_WEB_URL=https://altobelli.qzz.io MD_TO_WEB_API_KEY=mdw_... md-to-web deploy note.md --json
```

All commands (except `login`) support `--json`. Run `md-to-web --help` for full details.

## Operations & Observability

- **Dynamic OpenGraph cards:** `GET /api/og/:slug.png` (`1200×630` PNG rendered with `satori` + `@resvg/resvg-js` and cached on disk under `/data/og-cache/`).
- **HTTP caching:** `ETag` + `Cache-Control` (`304 Not Modified`) on `/post/:slug` and `/api/og/*`.
- **Structured JSON logs & metrics:** Every API request logs single-line JSON with `request_id`, `method`, `path`, `status`, and `duration_ms`; Prometheus metrics are exposed at `GET /api/metrics`.
- **Cookie-free analytics & TTL links:** Privacy-first view counts (14-day chart + top referrers) in `/dashboard`, and optional link expiration (`24h` / `7d` / `never`).
- **Backups & restore drill:** `scripts/backup-sqlite.sh` runs an online `VACUUM INTO` snapshot; verify integrity anytime with `scripts/restore-test.sh`.

## Roadmap

- **Uptime Kuma** on the VPS monitoring `altobelli.qzz.io` and `/api/health` with Telegram/Discord alerts
- Stricter **CSP** (replace `'unsafe-inline'` in `script-src` with hashes/nonces)
- **OpenTofu / Terraform** (`infra/`) to reproduce the Azure VM as code
- **Trivy** image scanning in CI and offsite SQLite backups to Cloudflare R2

## License

MIT
