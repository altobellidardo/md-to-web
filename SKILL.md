---
name: md-to-web
description: Publish Markdown notes, reports, or tables to shareable web pages on a self-hosted md-to-web instance using the CLI (`--json`) and an API key.
---

# md-to-web Publishing Skill

Use this skill when the user asks you to publish, share, update, list, or delete a Markdown document on `md-to-web` (for example `https://altobelli.qzz.io`).

## Prerequisites

1. **CLI bundle** (single ~80 KB file for [Bun](https://bun.sh)):
   - macOS / Linux:
     ```bash
     curl -fsSL https://github.com/altobellidardo/md-to-web/releases/download/cli-latest/md-to-web.js -o /usr/local/bin/md-to-web && chmod +x /usr/local/bin/md-to-web
     ```
   - Windows (PowerShell):
     ```powershell
     irm https://github.com/altobellidardo/md-to-web/releases/download/cli-latest/md-to-web.js -OutFile md-to-web.js
     ```
2. **Environment variables** (headless / CI / agents — no browser login needed):
   - `MD_TO_WEB_URL`: base URL of the instance (e.g. `https://altobelli.qzz.io`).
   - `MD_TO_WEB_API_KEY`: revocable API key (`mdw_...`) created in `/user` with `write` scope (or `read` for `list` only).

Never print or log `MD_TO_WEB_API_KEY`.

## Commands (always pass `--json` when parsing output)

### Check server health

```bash
bun md-to-web.js status --json
```

### Publish a Markdown file

```bash
bun md-to-web.js deploy note.md --title "Weekly Summary" --slug weekly-summary --ttl 7d --json
```

- `--ttl` accepts `24h`, `7d`, or `never` (default).
- Returns JSON containing `{ "id", "slug", "title", "url" }`.
- Share the returned `url` with the user. Published pages automatically generate a dynamic `1200x630` OpenGraph card at `/api/og/<slug>.png`.

### Update an existing page

```bash
bun md-to-web.js update <id-or-slug> note.md --title "Updated Title" --json
```

### List published pages

```bash
bun md-to-web.js list --json
```

### Delete a page

Always confirm with the user before deleting:

```bash
bun md-to-web.js delete <id-or-slug> --yes --json
```

## Notes

- Output is always clean JSON when `--json` is passed.
- API keys can only manage posts and read analytics; they cannot create/revoke other API keys or modify user profile settings.
