# Raven

A personal budget app: crow's features and stack, rebuilt with a new design and a sturdier sync layer.

```bash
pnpm install
pnpm db:seed   # optional: a year of demo data
pnpm dev       # http://localhost:3001
```

## Stack

TanStack Start (React 19, file-based routing, server functions) · Drizzle ORM on libSQL/SQLite (`data/raven.db`, or any Turso URL in `DATABASE_URL`) · Zustand · Tailwind CSS v4 + Radix primitives · Motion for animation · Recharts · cmdk · Zod · Vitest + Testing Library · Biome · Husky.

## Design

Structured like a working product, with color and motion used deliberately rather than everywhere.

- **Palette.** Blue-black surfaces (dark) and cool paper (light), one violet accent, and fixed data colors for income, spending, needs, wants and savings. A teal-to-violet gradient appears only on the brand mark, the primary button, the active nav marker and the month-progress bar.
- **Atmosphere.** A slow, low-contrast glow drifts behind the top of each page and takes on that section's color.
- **Motion.** Content rises in on navigation, numbers count up, sparklines, rings, meters and charts draw in, and selection indicators slide. Nothing loops or bounces, and it all respects `prefers-reduced-motion`.
- **Type and layout.** Geist throughout with tabular figures, plain page titles, KPI strips with hairline dividers, and solid cards with a faint hover light.
- **Accessibility.** Status always comes as an icon plus words, never color alone, and every chart has a table view.

Tokens live in `src/index.css`; the motion language in `src/lib/motion.ts`; reusable pieces in `src/components/kit`.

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
| `pnpm check`                      | Typecheck, lint, test      |
| `pnpm test:coverage`              | Tests with coverage        |
| `pnpm db:generate` / `db:migrate` | Drizzle migrations         |
| `pnpm db:seed` / `db:reset`       | Demo data / empty defaults |

Keyboard: `⌘K` palette · `N` new transaction · `[` / `]` previous / next month.
