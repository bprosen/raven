# CLAUDE.md

Guidance for Claude Code (and people) working in this repository. **Design rules live in [DESIGN.md](DESIGN.md)**: read it before any change someone will see.

Raven is a single-user personal budgeting app: TanStack Start (React 19) + Drizzle on libSQL/SQLite, Zustand, Tailwind v4 + Radix, Motion, Recharts. pnpm only. Node ≥ 22.18.

## Commands

```bash
pnpm dev                  # http://localhost:3001 (crow, the app Raven was built from, uses 3000)
pnpm check                # typecheck + Biome + all unit/page tests; must pass before a change is done
pnpm test                 # Vitest watch mode
pnpm vitest run src/domain/calc.test.ts        # one file
pnpm vitest run -t "drops writes queued"       # tests whose name matches
pnpm lint:fix             # Biome lint + format with fixes
pnpm build && pnpm serve  # production build, served by scripts/serve.ts on :3000
pnpm db:generate          # new migration in drizzle/ after editing src/server/db/schema.ts
pnpm db:seed              # replace ALL data with a year of demo data
pnpm db:reset             # empty database with default categories

pnpm docker:up            # production image on http://localhost:8080, data in the raven-data volume
pnpm docker:down          # stop it (the volume is kept)
pnpm e2e                  # Playwright suite in Docker against a throwaway app with an empty database
pnpm e2e:local            # same suite without Docker (build + serve on :3100, needs `playwright install chromium`)
```

The database is `data/raven.db` by default; `DATABASE_URL` in `.env` overrides it (any libSQL URL, including Turso). In Docker it is `/data/raven.db`. Migrations run automatically on first connection (`prepareDb`), so `db:migrate` is rarely needed. The Husky pre-commit hook runs lint-staged, typecheck and tests.

## Workflow

1. **Understand first.** Read the files you'll touch and their tests. For UI, read DESIGN.md and look at a neighbouring page that does something similar.
2. **Plan the smallest change** that fits the existing layers. Reuse `domain/` functions and `kit/` components before writing new ones.
3. **Write the tests with the change** (see Testing). A bug fix starts with a failing test.
4. **Verify.** `pnpm check` must pass. For a change in persistence, the server or a user flow, also run `pnpm e2e`. For a visual change, look at the page in the browser in dark, light and at phone width.
5. **Review.** Before calling a non-trivial change done, run the relevant agents below on the diff and address what they find.

### Agents

Project agents live in `.claude/agents/`. They review; they don't commit. Use them on the current diff (`git diff main...`) or on a named area.

| Agent                    | Use it for                                                                      |
| ------------------------ | ------------------------------------------------------------------------------- |
| `code-quality-reviewer`  | Every non-trivial change: layering, types, naming, duplication, CLAUDE.md rules |
| `design-reviewer`        | Any change to what's on screen: tokens, kit usage, motion, copy, DESIGN.md      |
| `accessibility-reviewer` | New or changed UI: names, keyboard, focus, contrast, color-alone status         |
| `performance-reviewer`   | Store selectors, renders, derived data, bundle size, queries, chart cost        |
| `test-reviewer`          | Whether the tests prove the change: gaps, weak assertions, wrong test layer     |
| `security-reviewer`      | Server functions, validation, CSRF, file import/export, Docker, secrets         |
| `e2e-author`             | Writing or fixing Playwright specs in `e2e/` and running them in Docker         |

A change that touches UI should get at least `code-quality-reviewer`, `design-reviewer` and `accessibility-reviewer`. A change to `src/server/` or `src/store/` should get `code-quality-reviewer`, `test-reviewer` and `security-reviewer`.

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

**Production server.** `vite build` emits a fetch handler (`dist/server/server.js`) and static files (`dist/client`). `scripts/serve.ts` wraps both in `node:http` with no dependencies: hashed `/assets` get a one-year immutable cache, `/healthz` answers without the database, everything else goes to TanStack Start. The Docker image runs it directly (Node type stripping). Keep it dependency-free.

**Domain layer** (`src/domain/`): pure functions and types for money, dates, budget math (`calc.ts`, with budget rows and carry-over in `budget.ts`), accounts and net worth, recurring schedules, income sources, payee suggestions, splits, goals and what-if projections. It must not import React, the store or server code. Dates are `YYYY-MM-DD` strings with no timezone; months are `YYYY-MM`.

**UI layers:**

- `components/ui/`: shadcn/Radix primitives. Restyled, but excluded from Biome and coverage.
- `components/kit/`: Raven's own building blocks (`Panel`/`ChartPanel`, `Stat` + `STAT_STRIP`, `PageHeader`, `Segmented`, `Money`/`AnimatedNumber`, `Meter`/`Ring`/`Sparkline`). See DESIGN.md → Components.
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

**Design system** in one paragraph (details in DESIGN.md): Instrument Sans with tabular figures; ink is the primary action and one blue (`--link`) marks links, focus and selection; no gradients; data colors (`--needs`, `--wants`, `--savings`, `--income`, `--unassigned`) encode data only; status colors sit beside words via `StatusText`/`StatusLabel`; 4 px corners on controls, square on data; sections are divided by a 1 px rule, not cards; shadows only on things that float; every chart has a `DataTable` twin; motion from `src/lib/motion.ts` shows what changed, then stops, and respects reduced motion; copy is plain and factual.

## Coding standards

### TypeScript

- No `any`. Prefer type guards and typed data to casts: `cssVars()` from `lib/css.ts` for CSS custom properties, `options.find(...)` to narrow a string to a union. A cast or `!` that remains needs a `// Safe: …` comment on the line above.
- Types for domain data come from `domain/types.ts`; runtime validation from Zod schemas in `domain/schemas.ts`. Don't redeclare a shape that already exists; derive it (`z.infer`, `Pick`, `Omit`).
- Exhaustive `switch` over unions (let the compiler catch a missing case). No enums; use string-literal unions.
- `import type` for type-only imports (`verbatimModuleSyntax` enforces it). Use the `@/` alias, not long relative paths, outside a folder's own siblings.

### Naming and files

- Files are `kebab-case.tsx`. Components are `PascalCase`, hooks `useThing`, constants `SCREAMING_SNAKE` only for true module-level constants.
- Name things by what they mean in the domain ("carry-over", "split", "income source"), matching the words on screen.
- Server-only files end in `.server.ts`; server function modules in `.functions.ts`.
- Keep a page's small helpers in its route file. Once a file passes about 250 lines, move sections into `components/<page>/`.
- A comment explains _why_, or a non-obvious rule. Each module starts with a short doc comment saying what it is for.

### React and state

- Read the store with narrow selectors (`useBudget((s) => s.transactions)`), never the whole state. Use `useShallow` when a selector returns a new object or array.
- Derived data (budget rows, totals, chart series) comes from pure `domain/` functions, memoized with `useMemo` on the inputs it reads.
- Components don't call server functions. They call store actions; the store persists.
- No effects for derived state. Effects are for subscriptions and the DOM.
- Lists use stable keys from ids, never array indexes for data that can reorder.

### Money, dates, colors

- **Money** is always integer cents (`Cents`). Parse and format only through `domain/money.ts` (`parseMoney`, `formatMoney`, or the `useMoney()` hook). Never floats, never ad-hoc `Intl` calls in components.
- **Dates** are `YYYY-MM-DD` strings via `domain/dates.ts`. Never pass a date-only string to `new Date()`: it parses as UTC midnight and shifts a day in western timezones. (Full ISO timestamps, like a backup's `exportedAt`, are fine.)
- **Colors** are CSS tokens only (`var(--needs)`, `bg-primary`, `text-muted-foreground`…). No raw hex or one-off colors in components; the favicon data URI and the `theme-color` meta tag are the only exceptions.

### Server and data

- Every server function validates its input with a Zod schema. Never trust the client's shape, ids or amounts.
- Multi-row writes run in `db.transaction`. Bulk inserts are chunked (SQLite caps bound parameters; see `CHUNK` in `budget-data.server.ts`).
- Schema changes: edit `schema.ts`, run `pnpm db:generate`, commit the migration. Never edit a migration that has been committed.
- Errors thrown in server functions surface through the sync queue's toast and reload; don't swallow them.

### Errors and edge cases

- Validate at the boundary (forms, server functions, imports); trust typed data inside.
- Empty data is a normal state: every page must render with an empty database and with a year of demo data.
- Never leave `console.log` in committed code (the production server's startup line and error log are the exceptions).

### Performance

- Don't recompute whole-dataset aggregates in render; memoize, or compute once per month in `domain/`.
- Keep route components lazy (file routes already split). Don't import heavy modules (Recharts, cmdk) into the shell.
- Watch the build output for chunk sizes when adding a dependency.

### Security

- Secrets never enter the repo or the Docker image (`.env` is ignored by git and `.dockerignore`).
- File imports are parsed with Zod and confirmed before replacing data.
- The Docker image runs as the unprivileged `node` user.

## Testing

Every change comes with tests, pages included.

- **Domain, store, queue and repository logic** get unit tests.
- **Repository tests** use `createTestDb()` from `src/server/test-db.ts` and start with `// @vitest-environment node`.
- **Store tests** that check backend calls swap in a recording backend with `setBackend` and `await whenSaved()`.
- **Component tests** use Testing Library in jsdom.
- **Page tests** live in `src/test/pages/` and use `renderApp(path, data?)` from `src/test/render-app.tsx`. It renders the real route tree, shell and dialogs with an in-memory router, hydrates the store from `fixture()` (a small dataset dated relative to today), and returns `{ user, router }`. Assert on the screen and on `useBudget.getState()`.
- Server functions are mocked for every Vitest test in `src/test/mock-server.ts`; the store persists through the in-memory backend.
- `renderApp` replaces the root route's `<html>/<body>` shell. Rendering that shell inside a test container hangs pointer events, so never render the root route any other way.
- Query by role and accessible name (`getByRole("button", { name: "Add" })`), the way people find things. `getByText` for copy; test ids only as a last resort.

### End-to-end (Playwright)

The e2e suite in `e2e/` is the only thing that exercises the real server, the real database and the production build together. Add or update a spec when a change affects persistence, a server function, routing, the production server or Docker.

- Run with `pnpm e2e` (Docker, the default and what CI-like checks use) or `pnpm e2e:local`. The report lands in `playwright-report/`.
- Specs import `test`, `expect`, `open`, `saved` and `unique` from `e2e/fixtures.ts`. Every test fails on console or page errors; declare expected ones with `test.use({ expectedErrors: [...] })`.
- Tests share one database and run serially. Each test creates the data it asserts on with `unique(...)` names and never depends on another test. A test that replaces all data (demo data, import, clear) goes last in its file and says so.
- Prove persistence by reloading: act, `await saved(page)`, `page.reload()`, assert again.
- The Playwright image tag in `e2e/Dockerfile` must match the exact `@playwright/test` version in `package.json`. Bump both together.
- Smoke specs also run on a phone viewport (`phone` project).

## Done means

- `pnpm check` passes.
- `pnpm e2e` passes when the change touches persistence, the server, routing or Docker.
- For visual changes, the page has been looked at in the browser in dark, light and at phone width (DESIGN.md → Checking a visual change).
- The relevant agents have reviewed the diff and their findings are fixed or consciously declined.

## Rules

- **Dependencies:** propose new packages and wait for approval before installing.
- **Commits:** only when asked, with short imperative messages. Work on a branch, not `main`.
- **Generated files:** never edit `src/routeTree.gen.ts` or committed migrations by hand.
