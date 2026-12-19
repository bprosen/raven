# Raven

A personal budget app: crow's features and stack, rebuilt with a new design and a sturdier sync layer.

```bash
pnpm install
pnpm db:seed   # optional: a year of demo data
pnpm dev       # http://localhost:3001
```

## Stack

TanStack Start (React 19, file-based routing, server functions) · Drizzle ORM on libSQL/SQLite (`data/raven.db`, or any Turso URL in `DATABASE_URL`) · Zustand · Tailwind CSS v4 + Radix primitives · Motion for animation · Recharts · cmdk · Zod · Vitest + Testing Library · Playwright · Biome · Husky · Docker.

## Design

Plain paper (light) and graphite (dark), Instrument Sans with tabular figures, ink as the primary action and one blue for links, focus and selection. Color encodes data or status, never decoration; status always comes in words; every chart has a table; motion shows what changed, then stops, and respects reduced motion.

The full system is in [DESIGN.md](DESIGN.md). Tokens live in `src/index.css`, the motion language in `src/lib/motion.ts`, reusable pieces in `src/components/kit`.

## Docker

```bash
pnpm docker:up     # production image on http://localhost:8080 (RAVEN_PORT to change), data in the raven-data volume
pnpm docker:down   # stop it; the volume is kept
pnpm e2e           # Playwright end-to-end suite in Docker against a throwaway app with an empty database
```

The image builds with `vite build` and runs `scripts/serve.ts`, a dependency-free Node server, as the non-root `node` user, with a `/healthz` health check. The database is `/data/raven.db` inside the container; set `DATABASE_URL` to use another libSQL URL.

## Working with Claude Code

`CLAUDE.md` holds the coding standards and workflow, `DESIGN.md` the design rules, and `.claude/agents/` has review agents (code quality, design, accessibility, performance, tests, security) plus an e2e author.

## What changed from crow

- **Ordered saves.** Writes go through a serial queue (`src/store/sync-queue.ts`), so a quick create-then-edit can't reach the server out of order. If a write fails, the writes queued behind it are dropped and the store reloads from the database.
- **CSRF protection** on server functions (`src/start.ts`).
- **Confirmation before "Load demo data"**, which replaces everything.
- **Accounts and net worth.** Track checking, savings, cash, investments, cards and loans. Transactions can name an account, and card payments or savings moves are transfers that don't count as spending. The Accounts page charts net worth month by month.
- **Split transactions.** One payment divided across categories; the parts must add up to the total and are edited or deleted together.
- **Remembered payee categories.** Typing a payee you've used before fills in the category you usually pick for it, and past payees autocomplete.
- **Budget carry-over** per category: unspent budget adds to next month, overspending comes out of it, starting from the month you turn it on.
- **Backup export and import** in Settings: everything in one JSON file. Imports are checked first and need a confirmation, since they replace your data.
- **Income averages** on the Groups page (crow always showed $0).
- **Income sources.** Save where income comes from (an employer, a client) with its category and usual amount. Picking one in the transaction dialog fills all three, and typed names snap to the saved spelling. Renaming a source can rename its past income too.
- **Theme remembered** per browser, with no flash on load.
- **Leaner dependencies.** Unused packages removed; build-only tools moved to devDependencies.

## Scripts

| Command                           | What it does               |
| --------------------------------- | -------------------------- |
| `pnpm dev` / `build` / `start`    | Develop, build, preview    |
| `pnpm serve`                      | Serve the production build |
| `pnpm check`                      | Typecheck, lint, test      |
| `pnpm test:coverage`              | Tests with coverage        |
| `pnpm e2e` / `e2e:local`          | Playwright, Docker / local |
| `pnpm docker:up` / `docker:down`  | Run the app in Docker      |
| `pnpm db:generate` / `db:migrate` | Drizzle migrations         |
| `pnpm db:seed` / `db:reset`       | Demo data / empty defaults |

Keyboard: `⌘K` palette · `N` new transaction · `[` / `]` previous / next month.
