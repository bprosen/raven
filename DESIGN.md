# DESIGN.md

The Raven design system: what the app looks like, why, and the rules a change must follow. `CLAUDE.md` covers code and process; this file covers everything a person sees. The `design-reviewer` agent (`.claude/agents/design-reviewer.md`) checks changes against it.

Sources of truth, in this order: the tokens in `src/index.css`, the motion language in `src/lib/motion.ts`, the building blocks in `src/components/kit/`. If this file and the code disagree, fix one of them in the same change.

## Principles

1. **A working tool, not a showcase.** Raven is used weekly to answer "where did my money go, and am I on track?" Every screen leads with that answer: a headline figure, a sentence, then detail.
2. **Color carries meaning or nothing.** Ink and paper do the layout. Color appears only to encode data, show status (always next to words), or mark the one interactive accent (blue).
3. **Motion shows what changed, then stops.** It explains a change. It never decorates, loops or waits.
4. **Plain words.** Labels say what a thing is; status says what happened and what to do. No jokes, no "Oops!", no cute empty states.
5. **Accessible by construction.** Nothing is conveyed by color alone, every chart has a table, every control has a name, and reduced motion is respected everywhere.

## Color

All colors are CSS custom properties in `src/index.css`, defined for light (`:root`, plain paper) and dark (`.dark`, graphite). Components use only tokens (`bg-primary`, `text-muted-foreground`, `var(--needs)`): never raw hex, `rgb()`, `oklch()` or Tailwind palette classes like `text-gray-500`. The two exceptions are the favicon data URI and the `theme-color` meta tag.

### Surfaces and ink

| Token                                     | Use                                                         |
| ----------------------------------------- | ----------------------------------------------------------- |
| `--background` / `--surface`              | Page and section background (the same, sections are flat)   |
| `--surface-2` / `--muted` / `--secondary` | Quiet fills: table header, hover row, secondary button      |
| `--foreground`                            | Body text                                                   |
| `--muted-foreground`                      | Secondary text, labels, axis text                           |
| `--faint`                                 | Tertiary text: hints, timestamps (still meets AA at 13 px)  |
| `--primary` / `--primary-foreground`      | **Ink.** The primary action button is the text color        |
| `--border` / `--hairline`                 | The 1 px rule between sections and rows                     |
| `--input`                                 | Border of inputs and secondary buttons                      |
| `--link` / `--ring`                       | **The one blue:** links, focus rings, selection             |
| `--accent`                                | Selected row or option background (a pale wash of the blue) |
| `--destructive`                           | Destructive buttons and their confirmations                 |
| `--overlay-shadow`                        | Menus, dialogs, toasts. Nothing else casts a shadow         |

There is no gradient anywhere, including buttons, the brand mark and progress bars.

### Data colors

Data colors always mean the same thing, on every page and chart:

| Token          | Meaning                                           |
| -------------- | ------------------------------------------------- |
| `--needs`      | The main series. Also `--spending` (same value)   |
| `--wants`      | Second series: discretionary spending             |
| `--savings`    | Savings and debt payments                         |
| `--income`     | Income                                            |
| `--unassigned` | Money not yet given a job; empty share of a whole |
| `--on-data`    | Text drawn on top of a data-colored fill          |

A chart with one series uses `--needs`. Don't introduce a new data color for a new chart; reuse these by meaning. Goal colors (`--violet`, `--sky`, `--emerald`, `--amber`, `--rose`, `--teal`, via `.tone-*`) mark a user's own goals and are only used for small marks: an icon tile, a swatch, a ring.

### Status colors

`--good`, `--warn` and `--bad` show status and **always sit beside words**. Never tint a number, row or bar red without a label saying why. Use `StatusText` / `StatusLabel` from `kit/progress.tsx`, which pair the color with words and, when needed, an icon.

- An icon appears only when the status needs a decision (close to limit, over, no budget, behind, past due) or confirms one (funded, reached).
- On track is plain text, with no icon and no green.

## Typography

One family: **Instrument Sans**, variable 400–700, self-hosted from `src/assets/fonts/` with its license (`OFL.txt`) beside it. Figures are tabular everywhere (`.num`), so columns of money line up. Geist Mono is only for code-like values (ids, file names).

| Role             | Size / weight | Where                                         |
| ---------------- | ------------- | --------------------------------------------- |
| Headline figure  | 66 / 500      | The one number a page leads with (`.display`) |
| Page title       | 30 / 600      | `PageHeader` `<h1>`                           |
| Section title    | 18 / 600      | `Panel` heading                               |
| Summary sentence | 17 / 400      | The plain-language line under a headline      |
| Body and tables  | 15 / 400      | Everything else                               |
| Labels           | 13 / 500      | Form labels, column headers, eyebrows         |

Don't add sizes between these. Page titles are nouns ("Budget", "What if"); they don't change with data.

## Shape and layout

- **Corners.** 4 px on controls (buttons, inputs, menus, dialogs). Square on data: bars, swatches, table cells, chart marks.
- **Sections, not cards.** Sections are separated by a 1 px rule (`Panel`), with no background change, border box or shadow. `--card-shadow` is `none` on purpose.
- **Shadows float.** Only menus, popovers, dialogs and toasts have a shadow (`--overlay-shadow`).
- **Stat strips.** A row of KPIs uses `Stat` inside `STAT_STRIP`: hairline dividers, two columns on phones, four on desktop.
- **Width.** Every page must work at 375 px. On phones the sidebar becomes the bottom `MobileDock`; tables either fit or scroll horizontally inside their panel, never the page.

## Components

Build pages from `src/components/kit/` before reaching for raw `ui/` primitives:

| Need                          | Use                                                                |
| ----------------------------- | ------------------------------------------------------------------ |
| Page title, meta, actions     | `PageHeader`                                                       |
| A section                     | `Panel` (+ `PanelHeader`)                                          |
| A chart                       | `ChartPanel` with a `DataTable` twin (required)                    |
| A KPI                         | `Stat` + `Delta`, in `STAT_STRIP`                                  |
| Money on screen               | `Money` (static) or `AnimatedNumber` (headline figures that count) |
| Money input                   | `MoneyInput` (parses through `domain/money.ts`)                    |
| Usage against a limit         | `Meter`                                                            |
| Progress toward a goal        | `Ring`                                                             |
| Share of a whole              | `ShareBar` / `SegmentedBar` + `Legend`                             |
| A trend in a row              | `Sparkline`                                                        |
| Status                        | `StatusText` / `StatusLabel`                                       |
| Two to four exclusive choices | `Segmented`                                                        |
| Category or goal icon         | `ItemIcon`, `IconTile`, `IconPicker` (keys from `domain/icons.ts`) |
| Entrance motion               | `Rise` / `Stagger` from `kit/reveal.tsx`                           |

Before adding a new kit component, check whether an existing one takes a prop that covers the case.

### Meters

Usage bars fill in the main series (`--needs`). Money past the limit is drawn in `--bad`, and the scale shrinks so the limit sits where the normal fill ends, which keeps the overflow visible. A small tick marks where spending would be at an even pace through the month. The words beside the meter ("$40 left", "$12 over") carry the status.

### Charts

Recharts, one file per chart in `src/components/charts/`, sharing axis, grid and tooltip settings from `chart-utils.tsx` and `money-tooltip.tsx`.

- Every chart sits in a `ChartPanel` and has a `DataTable` twin with the same numbers.
- Gridlines use `--gridline`, axis text `--muted-foreground` at 13 px, money is formatted by `formatMoney`.
- No 3D and no dual axes. A donut shows the top few categories and folds the rest into "Everything else" (see `category-donut.tsx`); past that, use a bar chart.
- Legends name series in plain words and use the data colors by meaning.

### Icons

Lucide line icons only, drawn at the text's size and color. Category and goal icons are keys from `domain/icons.ts`, rendered by `kit/item-icon.tsx`. A new icon needs a key, a component and a label. **No emoji in the UI.**

### Forms and dialogs

- Create and edit forms are dialogs in `src/components/dialogs/` that slide in from the right.
- Every input has a visible label. Errors are written next to the field in words, and the submit button is disabled until the form is valid, with the reason shown.
- Destructive actions sit behind an `AlertDialog` whose title asks the question ("Clear all data?") and whose confirm button repeats the action ("Clear everything").

## Motion

Defined in `src/lib/motion.ts`. Use those constants; don't write ad-hoc durations or easings.

| What                   | How                                                                    |
| ---------------------- | ---------------------------------------------------------------------- |
| Sections on navigation | `rise`: up 10 px and fade in over 0.5 s, `EASE_OUT`, one after another |
| Headline figure        | Revealed or counted up once (`AnimatedNumber`)                         |
| Bars and meters        | Fill to their value (`METER.fill`), overflow after (`METER.over`)      |
| Lines                  | Draw left to right once                                                |
| Selection indicators   | Slide with `spring`                                                    |
| Dialogs                | Slide in from the right in 0.32 s                                      |

Rules:

- No looping animation, pulsing, shimmer skeletons or bouncing.
- No cascades across list items (rows in a table don't stagger in). Stagger sections, not rows.
- Everything respects reduced motion: the root wraps the app in `<MotionConfig reducedMotion="user">`. Any CSS animation needs a `prefers-reduced-motion` override.
- Animate `transform` and `opacity` only, never layout properties.

## Copy

- Plain and factual. "Spending, day by day", not "Your spending journey".
- Sentence case for everything: titles, buttons, labels.
- Buttons are verbs ("Add", "Save", "Load demo data"). Confirmations repeat the verb.
- Money is always formatted by `formatMoney` / `useMoney()`, never by hand.
- Dates show as the user's locale formats them; months as "December 2026".
- Empty states say what's missing and what to do: "No accounts yet. Add your bank accounts, cards and loans to see your net worth."

## Accessibility checklist

- Text contrast meets WCAG AA in both themes (tokens are tuned for it; don't put `--faint` text on `--surface-2`).
- Every interactive element is reachable by keyboard, has a visible focus ring (`--ring`) and an accessible name.
- Icon-only buttons have an `aria-label`. Decorative icons are `aria-hidden`.
- Status is words (with an icon when it needs a decision), never color alone.
- Charts have a `DataTable` twin; dialogs trap focus and return it on close (Radix does this).
- Touch targets are at least 40 px on phone layouts.

## Checking a visual change

A visual change is done when the page has been looked at in the browser:

1. In **dark** and **light** themes.
2. At **phone width** (375 px) and desktop.
3. With **reduced motion** on (DevTools → Rendering → `prefers-reduced-motion: reduce`): nothing should move.
4. With the demo data loaded (Settings → Load demo data) and with an empty database.
