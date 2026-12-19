# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Raven is a single-user personal budgeting app: TanStack Start (React 19) + Drizzle on libSQL/SQLite, Zustand, Tailwind v4 + Radix, Motion, Recharts. pnpm only.

## Commands

```bash
pnpm dev                  # http://localhost:3001 (crow, the app Raven was built from, uses 3000)
pnpm check                # typecheck + Biome + all tests; must pass before a change is done
pnpm test                 # Vitest watch mode
pnpm vitest run src/domain/calc.test.ts        # one file
pnpm vitest run -t "drops writes queued"       # tests whose name matches
pnpm lint:fix             # Biome lint + format with fixes
pnpm build                # production build (dist/)
pnpm db:generate          # new migration in drizzle/ after editing src/server/db/schema.ts
pnpm db:seed              # replace ALL data with a year of demo data
pnpm db:reset             # empty database with default categories
```

The database is `data/raven.db` by default; `DATABASE_URL` in `.env` overrides it (any libSQL URL, including Turso). Migrations run automatically on first connection (`prepareDb`), so `db:migrate` is rarely needed. The Husky pre-commit hook runs lint-staged, typecheck and tests.

## Architecture

**Data flow is client-first.** The root route's loader (`src/routes/__root.tsx`) loads the entire dataset once through a server function and hydrates the Zustand store (`src/store/budget-store.ts`). From then on the store is the source of truth: every action updates state optimistically (ids are generated client-side) and then queues the matching write.

**Writes go through a serial queue** (`src/store/sync-queue.ts`). Writes run one at a time in the order they happened. If one fails, everything queued behind it is dropped, a toast appears, and the store reloads from the database. `useSync` exposes the queue status (the top bar uses its pending count to warn before the tab closes with unsaved writes); `whenSaved()` lets tests await the queue. To persist a new kind of change:

1. Add a method to `BudgetBackend` (`src/store/backend.ts`) and implement it in both `memoryBackend` and `serverBackend`.
2. Add a server function in `src/server/functions/`.
3. Call it from a store action via `persist(...)`.

**Server layering.** Keep these three layers separate:

- `server/functions/*.functions.ts` only validates input with Zod schemas from `domain/schemas.ts`, gets the db and calls a repository.
- `server/repositories/*.server.ts` holds the Drizzle queries; multi-row writes use `db.transaction`.
- `server/db/mappers.ts` is the only place that translates database NULLs to optional domain fields.

Never import `*.server.ts` or `db/client.server.ts` from components or loaders. The CSRF middleware in `src/start.ts` protects server functions. Routes render client-side (`defaultSsr: false`).

**Domain layer** (`src/domain/`): pure functions and types for money, dates, budget math (`calc.ts`, with budget rows and carry-over in `budget.ts`), accounts and net worth, recurring schedules, income sources, payee suggestions, splits, goals and what-if projections. It must not import React, the store or server code. Dates are `YYYY-MM-DD` strings with no timezone; months are `YYYY-MM`.

**UI layers:**

- `components/ui/`: shadcn/Radix primitives. Restyled, but excluded from Biome and coverage.
- `components/kit/`: Raven's own building blocks (`Panel`/`ChartPanel`, `Stat` + `STAT_STRIP`, `PageHeader`, `Segmented`, `Money`/`AnimatedNumber`, `Meter`/`Ring`/`Sparkline`).
- `components/shell/`: app frame (sidebar, top bar, ⌘K palette and shortcuts, backdrop).
- `components/dialogs/`: create/edit forms.
- `components/charts/`: one file per chart, with shared axis/grid settings in `chart-utils.tsx`.
- `components/<page>/` (`overview`, `transactions`, `budget`, `groups`, `goals`, `settings`, `what-if`): sections split out of a route file.

**Money model.**

- Transactions are income or spending and drive budgets.
- Each transaction may name an `accountId`. An account's balance is its opening balance plus income, minus spending, plus or minus transfers.
- Transfers are a separate entity (`Transfer`) for money moved between accounts, so budgets never see them. Debts (credit, loan) carry negative balances.
- A split purchase is stored as several ordinary transactions sharing a `splitId`, so budget math needs no special cases. Edit or delete them together through `replaceTransactions` / `splitGroup`.
- Payee categories aren't stored rules: `suggestCategory` reads them from recent history.
- Carry-over is per category via `rolloverFrom` (the month it starts), applied in `budgetRows`.

Routes are file-based in `src/routes/`; `routeTree.gen.ts` is generated, so never edit it. Every file in `src/routes/` becomes a route, so tests and helpers don't go there. Transaction filters live in the URL search params (`validateSearch`) so views are linkable.

**Design system.** Tokens are in `src/index.css`; the motion language is in `src/lib/motion.ts`.

- Type is Instrument Sans with tabular figures, self-hosted from `src/assets/fonts/` (keep `OFL.txt` beside it). Sizes: headline figure 66/500, page title 30/600, section title 18/600, summary sentence 17/400, table and body 15/400, labels 13/500.
- Ink (`bg-primary`, the text color) is the primary action. One blue (`--link`, `text-link`) marks links, focus and selection. There is no gradient.
- Data colors encode data only: `--needs` is the main series (and `--spending`), then `--wants`, `--savings` (savings & debt), `--income`, `--unassigned`. `--good`/`--warn`/`--bad` are status colors and always sit beside words.
- Status is always words, with an icon only when it needs a decision (close to limit, over, no budget, behind, past due) or confirms one (funded, reached). Never color alone. Use `StatusText`/`StatusLabel` from `kit/progress.tsx`.
- Shape: 4 px corners on controls, square corners on data (bars, swatches, tables). Sections are separated by a 1 px rule (`Panel`), not a card. Shadows only on things that float: menus, dialogs and toasts.
- Usage bars (`Meter`) fill in the main series; money past the limit is red and the scale shrinks so the limit sits where the fill ends; a tick marks an even pace.
- Category and goal icons are keys from `domain/icons.ts`, drawn as Lucide line icons by `kit/item-icon.tsx` (`ItemIcon`, `IconTile`, `IconPicker`). No emoji in the UI. A new icon needs a key, a component and a label.
- Every chart sits in a `ChartPanel` with a `DataTable` twin.
- Motion shows what changed, then stops: sections rise 10 px in 0.5 s, bars fill, lines draw left to right, overflow arrives last, dialogs slide in from the right in 0.32 s. It must respect reduced motion (the root uses `<MotionConfig reducedMotion="user">`): no looping animations, no list-item cascades.
- Copy is plain and factual, with no cute headlines.

## Rules

- **TypeScript:** no `any`. Prefer type guards and typed data to casts: `cssVars()` from `lib/css.ts` for CSS custom properties, `options.find(...)` to narrow a string to a union. A cast or `!` that remains needs a `// Safe: …` comment on the line above.
- **Money:** always integer cents (`Cents`). Parse and format only through `domain/money.ts` (`parseMoney`, `formatMoney`, or the `useMoney()` hook). Never use floats or ad-hoc `Intl` calls in components.
- **Colors:** only CSS tokens (`var(--needs)`, `bg-primary`, `text-muted-foreground`…). No raw hex or one-off colors in components; the favicon data URI and the `theme-color` meta tag are the only exceptions.
- **Domain purity:** `src/domain` stays free of React, the store and server code.
- **Tests:** every change comes with tests, pages included.
  - Domain, store, queue and repository logic get unit tests.
  - Repository tests use `createTestDb()` from `src/server/test-db.ts` and start with `// @vitest-environment node`.
  - Store tests that check backend calls swap in a recording backend with `setBackend` and `await whenSaved()`.
  - Component tests use Testing Library in jsdom.
  - Page tests live in `src/test/pages/` and use `renderApp(path, data?)` from `src/test/render-app.tsx`. It renders the real route tree, shell and dialogs with an in-memory router, hydrates the store from `fixture()` (a small dataset dated relative to today), and returns `{ user, router }`. Assert on the screen and on `useBudget.getState()`.
  - Server functions are mocked for every test in `src/test/mock-server.ts`; the store persists through the in-memory backend.
  - `renderApp` replaces the root route's `<html>/<body>` shell. Rendering that shell inside a test container hangs pointer events, so never render the root route any other way.
- **File size:** keep a page's small helpers in its route file. Once a file passes about 250 lines, move sections into `components/<page>/`.
- **Done means:**
  - `pnpm check` passes.
  - For visual changes, the page has been looked at in the browser in dark, light and at phone width.
- **Dependencies:** propose new packages and wait for approval before installing.
- **Commits:** only when asked, with short imperative messages.
