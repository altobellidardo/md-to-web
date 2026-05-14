## Exploration: md-to-web CLI Implementation

### Current State
- Backend: ElysiaJS + Prisma (SQLite). Minimal API for creating and fetching posts.
- Web: Anonymous deployment via a form. No ownership tracking.
- Structure: Next.js App Router (flat structure).

### Affected Areas
- `prisma/schema.prisma` — Add `clientId` to track deployments (even if anonymous).
- `src/app/api/[[...slug]]/route.ts` — Add list, delete, and status endpoints.
- `package.json` — Add CLI dependencies and binary entry.
- New Directory: `cli/` — Dedicated space for the CLI source code.

### Approaches
1. **Integrated CLI (Selected)** — Build the CLI within the same repository.
   - Pros: Shared types (`App` type from Elysia), easier maintenance, single repository.
   - Cons: `package.json` grows with CLI-specific dependencies.
   - Effort: Medium

2. **Separate Package** — Create a workspace or separate repo.
   - Pros: Decoupled dependencies, cleaner for distribution.
   - Cons: Overhead of managing multiple packages, harder to share types without a monorepo setup.
   - Effort: High

### Recommendation
Proceed with **Integrated CLI**. We can use `bun` to run the CLI during development and `pkg` or `bun build` to distribute it later. Sharing the Elysia `App` type with `@elysiajs/eden` in the CLI will ensure perfect type safety between the terminal and the server.

### Risks
- **Security**: "Anonymous" deletion based on `clientId` is weak. If someone gets the `clientId` (stored in plain text config), they can delete posts. We should warn users or add a "Delete Token" per post.
- **Prisma Migration**: Adding a field to a live database requires a migration.
- **Distribution**: Ensuring `bun x md-to-web` or similar works seamlessly.

### Ready for Proposal
Yes. The plan is to enhance the API first, then build the CLI tool using a premium UI library.
