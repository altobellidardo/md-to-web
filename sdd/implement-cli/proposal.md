# Proposal: md-to-web CLI Implementation

## Intent
To provide a first-class developer experience by allowing users to deploy markdown files directly from their terminal. This extends the "md to web" philosophy of simplicity and speed to the local development environment.

## Scope

### In Scope
- Add `clientId` tracking to the database and API to support "Anonymous Ownership".
- Expand the Elysia API with `list`, `delete`, and `status` endpoints.
- Create a `cli/` directory with the CLI source code.
- Implement commands: `deploy <file>`, `list`, `delete <id>`, and `status`.
- Implement a "Premium" terminal UI using `chalk`, `ora`, and `boxen`.
- Add a binary entry to `package.json` for distribution.

### Out of Scope
- Full User Accounts/Passwords (staying anonymous as requested).
- Editing existing deployments via CLI.
- Multi-file deployments (single .md file focus for v1).

## Capabilities

### New Capabilities
- **cli-deployment**: Ability to deploy markdown from terminal.
- **cli-management**: Ability to list and delete deployments from terminal.
- **server-ping**: Ability to check server health via CLI.

### Modified Capabilities
- **post-api**: Updated to handle `clientId` and supporting list/delete operations.

## Approach
1. **Database Update**: Add `clientId` to Prisma schema and run migration.
2. **API Expansion**: Update `src/app/api/[[...slug]]/route.ts` to support the new endpoints.
3. **CLI Scaffolding**: Create `cli/` with basic command parsing using `commander`.
4. **Eden Integration**: Use `@elysiajs/eden` for type-safe API calls in the CLI.
5. **UI Polish**: Integrate rich terminal components for the "Premium" experience.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `prisma/schema.prisma` | Modified | Added `clientId` field |
| `src/app/api/` | Modified | New endpoints and `clientId` logic |
| `cli/` | New | CLI source code |
| `package.json` | Modified | New dependencies and `bin` entry |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Client ID exposure | Medium | Stored in `~/.md-to-web/config.json`. Warn users that this is an anonymous token. |
| API abuse | Low | Add basic rate limiting to Elysia if needed. |

## Rollback Plan
- Delete `cli/` folder.
- Revert API changes.
- Prisma migration can be kept (non-breaking) or reverted if needed.

## Success Criteria
- [ ] `md-to-web deploy readme.md` returns a valid live URL.
- [ ] `md-to-web list` shows all local deployments.
- [ ] `md-to-web status` returns "Uplink Operational".
- [ ] CLI uses colors and boxes matching the web branding.
