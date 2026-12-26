---
name: md-to-web
description: Publish, update, list, or delete Markdown pages using the md-to-web CLI. Use when asked to publish a markdown file, share notes as a web link, or manage md-to-web posts from the terminal.
---

# md-to-web CLI

Always pass `--json` (and `--yes` for deletes) so commands run non-interactively and return structured output.

## Commands

- Check connection:
  `md-to-web status --json`
- Point CLI to a self-hosted instance:
  `md-to-web config --url https://md.example.com --json`
- Publish a Markdown file:
  `md-to-web deploy <file> --title "Optional Title" --json`
- Update an existing post:
  `md-to-web update <id> <file> --title "Optional Title" --json`
- List published posts:
  `md-to-web list --json`
- Delete a post:
  `md-to-web delete <id> --yes --json`

## Auth

If a command returns `Unauthorized`, tell the user to run `md-to-web login` interactively to authorize the CLI in their browser.
