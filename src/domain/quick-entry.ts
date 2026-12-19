/**
 * Quick entry: one line of text becomes a transaction, so adding several in a
 * row is type, Enter, type, Enter.
 *
 *   12.50 corner market            → expense, payee and category from history
 *   +2400 acme payroll             → income (a leading + means money in)
 *   18 lunch #dining @visa yesterday
 *   45 gas 12/3                    → dated 3 December (dates are month first: MM/DD/YYYY)
 *
 * The first number is the amount, `#word` picks a category, `@word` an
 * account, and a date sets the day. Whatever is left is the payee. Day words
 * (today, yesterday, fri, sunday) only count after the payee, so "sun valley
 * pizza" stays a payee.
 */
import { addDays, parseISODate, toISODate, weekdayIndex } from "./dates"
import { parseMoney } from "./money"
import { pastPayees, suggestForPayee } from "./payees"
import { findSource } from "./sources"
import type { Account, Category, Cents, IncomeSource, ISODate, Transaction, TxType } from "./types"

export interface QuickContext {
  today: ISODate
  categories: readonly Category[]
  accounts: readonly Account[]
  sources: readonly IncomeSource[]
  transactions: readonly Transaction[]
  /** Past payees of each type, most recent first (worked out once in `quickContext`). */
  payees: Record<TxType, string[]>
}

/** Builds the context once per data change, so typing doesn't re-sort every transaction. */
export function quickContext(data: Omit<QuickContext, "payees">): QuickContext {
  return {
    ...data,
    payees: {
      expense: pastPayees(data.transactions, "expense", 500),
      income: pastPayees(data.transactions, "income", 500),
    },
  }
}

export type CategoryReason = "tag" | "source" | "history"

export interface QuickEntry {
  type: TxType
  amount: Cents | null
  payee: string
  date: ISODate
  categoryId?: string
  /** Where the category came from: typed with #, the income source, or past transactions. */
  categoryReason?: CategoryReason
  accountId?: string
  /** The line set the type (+, an income #category or a saved source) or the day. */
  given: { type: boolean; date: boolean }
  /** Problems with what the line asks for (unknown #category or @account), in plain words. */
  problems: string[]
}

/** The editable fields of a quick-add transaction. */
export interface QuickFields {
  type: TxType
  amount: Cents
  payee: string
  /** "" when none is chosen yet. */
  categoryId: string
  date: ISODate
  accountId?: string
  categoryReason?: CategoryReason
}

export const emptyQuickFields = (today: ISODate, accountId?: string): QuickFields => ({
  type: "expense",
  amount: 0,
  payee: "",
  categoryId: "",
  date: today,
  accountId,
})

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")

const AMOUNT = /^[+-]?[$€£¥₹]?\d[\d.,]*$/
const ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})$/
const SLASH = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/
const WEEKDAY_NAMES = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
/** A date without a year this close ahead is taken as upcoming, not last year. */
const LOOK_AHEAD_DAYS = 7

/** Best match by exact name, then name prefix, then anywhere in the name. */
function bestMatch<T extends { name: string }>(items: readonly T[], query: string): T | undefined {
  const q = norm(query)
  if (!q) return undefined
  return (
    items.find((i) => norm(i.name) === q) ??
    items.find((i) => norm(i.name).startsWith(q)) ??
    items.find((i) => norm(i.name).includes(q))
  )
}

function validDate(y: number, m: number, d: number): ISODate | undefined {
  const date = new Date(y, m - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return undefined
  return toISODate(date)
}

/** today, yesterday, yday, or a weekday ("fri", "tues", "sunday"): the most recent one, counting today. */
function parseDayWord(w: string, today: ISODate): ISODate | undefined {
  if (w === "today") return today
  if (w === "yesterday" || w === "yday") return addDays(today, -1)
  const weekday = w.length >= 3 ? WEEKDAY_NAMES.findIndex((n) => n.startsWith(w)) : -1
  return weekday >= 0 ? addDays(today, -((weekdayIndex(today) - weekday + 7) % 7)) : undefined
}

/** MM/DD, MM/DD/YY(YY) or YYYY-MM-DD. Without a year it's the most recent one, or one in the next week. */
function parseNumericDate(w: string, today: ISODate): ISODate | undefined {
  const iso = ISO.exec(w)
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))
  const slash = SLASH.exec(w)
  if (!slash) return undefined
  const month = Number(slash[1])
  const day = Number(slash[2])
  if (slash[3]) {
    const y = Number(slash[3])
    return validDate(y < 100 ? 2000 + y : y, month, day)
  }
  const year = parseISODate(today).getFullYear()
  const thisYear = validDate(year, month, day)
  if (!thisYear) return undefined
  return thisYear > addDays(today, LOOK_AHEAD_DAYS) ? validDate(year - 1, month, day) : thisYear
}

/** A day word or date, relative to `today`. Numbers are month first (MM/DD/YYYY). */
export function parseDateWord(word: string, today: ISODate): ISODate | undefined {
  const w = word.toLowerCase()
  return parseDayWord(w, today) ?? parseNumericDate(w, today)
}

type Token =
  | { kind: "amount"; text: string; cents: Cents; income: boolean }
  | { kind: "category"; text: string; query: string }
  | { kind: "account"; text: string; query: string }
  | { kind: "date"; text: string; date: ISODate }
  | { kind: "word"; text: string }

type Candidate = Token | { kind: "maybe-date"; text: string; date: ISODate; dayWord: boolean }

function tokenize(input: string, today: ISODate): Token[] {
  let amountSeen = false
  const raw: Candidate[] = input
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((text): Candidate => {
      if (!amountSeen && AMOUNT.test(text)) {
        const cents = parseMoney(text.replace(/^[+-]/, ""))
        if (cents !== null) {
          amountSeen = true
          return { kind: "amount", text, cents, income: text.startsWith("+") }
        }
      }
      if (text.length > 1 && text.startsWith("#")) return { kind: "category", text, query: text.slice(1) }
      if (text.length > 1 && text.startsWith("@")) return { kind: "account", text, query: text.slice(1) }
      const lower = text.toLowerCase()
      const day = parseDayWord(lower, today)
      if (day) return { kind: "maybe-date", text, date: day, dayWord: true }
      const numeric = parseNumericDate(lower, today)
      if (numeric) return { kind: "maybe-date", text, date: numeric, dayWord: false }
      return { kind: "word", text }
    })

  // Day words are ordinary words when payee words follow them ("sun valley pizza").
  const lastWord = raw.findLastIndex((t) => t.kind === "word")
  let dateSeen = false
  return raw.map((t, i): Token => {
    if (t.kind !== "maybe-date") return t
    if (dateSeen || (t.dayWord && i < lastWord)) return { kind: "word", text: t.text }
    dateSeen = true
    return { kind: "date", text: t.text, date: t.date }
  })
}

/**
 * Reads one line of quick entry. Nothing is saved. `defaultType` is used when
 * the line doesn't say whether it's income (the type already chosen).
 */
export function parseQuickEntry(input: string, ctx: QuickContext, defaultType: TxType = "expense"): QuickEntry {
  const tokens = tokenize(input, ctx.today)
  const problems: string[] = []
  const active = ctx.categories.filter((c) => !c.archived)

  let amount: Cents | null = null
  let explicitIncome = false
  let date: ISODate | undefined
  let tagged: Category | undefined
  let accountId: string | undefined
  const words: string[] = []

  for (const t of tokens) {
    if (t.kind === "amount") {
      amount = t.cents
      explicitIncome = t.income
    } else if (t.kind === "date") date = t.date
    else if (t.kind === "category") {
      const match = bestMatch(active, t.query)
      if (match) tagged = match
      else problems.push(`No category matches “${t.query}”`)
    } else if (t.kind === "account") {
      const match = bestMatch(
        ctx.accounts.filter((a) => !a.archived),
        t.query,
      )
      if (match) accountId = match.id
      else problems.push(`No account matches “${t.query}”`)
    } else words.push(t.text)
  }

  const typed = words.join(" ")
  const source = findSource(ctx.sources, typed)
  const typeGiven = explicitIncome || tagged !== undefined || source !== undefined
  const type: TxType = !typeGiven
    ? defaultType
    : explicitIncome || tagged?.type === "income" || (!tagged && source)
      ? "income"
      : "expense"

  if (tagged && tagged.type !== type) {
    problems.push(`${tagged.name} is an ${tagged.type === "income" ? "income" : "expense"} category`)
    tagged = undefined
  }

  // Keep names consistent: a saved source's spelling, else the latest past spelling.
  const k = typed.toLowerCase()
  const payee =
    (type === "income" ? source?.name : undefined) ?? ctx.payees[type].find((p) => p.toLowerCase() === k) ?? typed

  const suggestion = tagged ? undefined : suggestForPayee(ctx, payee, type)
  return {
    type,
    amount,
    payee,
    date: date ?? ctx.today,
    categoryId: tagged?.id ?? suggestion?.categoryId,
    categoryReason: tagged ? "tag" : suggestion?.reason,
    accountId: accountId ?? (type === "income" ? source?.accountId : undefined),
    given: { type: typeGiven, date: date !== undefined },
    problems,
  }
}

/**
 * Lays a line over the fields it was typed on top of: only what the line
 * spells out changes. After adding a grocery run, typing "14 yesterday" keeps
 * the payee and category and changes just the amount and day. Parse the line
 * with `base.type` as its default type.
 */
export function mergeQuickEntry(base: QuickFields, entry: QuickEntry): QuickFields {
  const payeeGiven = entry.payee !== ""
  const keepCategory = entry.categoryReason !== "tag" && !payeeGiven && entry.type === base.type
  return {
    type: entry.type,
    amount: entry.amount ?? base.amount,
    payee: payeeGiven ? entry.payee : base.payee,
    categoryId: keepCategory ? base.categoryId : (entry.categoryId ?? ""),
    categoryReason: keepCategory ? base.categoryReason : entry.categoryReason,
    date: entry.given.date ? entry.date : base.date,
    accountId: entry.accountId ?? base.accountId,
  }
}

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")

/**
 * Tab completion: finishes the word being typed. `#gro` becomes `#groceries`,
 * `@vi` becomes `@visa`, and trailing payee words become a payee you've used
 * before. Returns the whole new line, or undefined when there's nothing to add.
 */
export function completeQuickEntry(input: string, ctx: QuickContext): string | undefined {
  if (!input || /\s$/.test(input)) return undefined
  const lastSpace = input.lastIndexOf(" ")
  const last = input.slice(lastSpace + 1)

  if (last.startsWith("#") || last.startsWith("@")) {
    const items = last.startsWith("#")
      ? ctx.categories.filter((c) => !c.archived)
      : ctx.accounts.filter((a) => !a.archived)
    const q = norm(last.slice(1))
    const match = q ? items.find((i) => norm(i.name).startsWith(q)) : undefined
    if (!match) return undefined
    const done = `${last[0]}${slug(match.name)}`
    return done === last ? undefined : `${input.slice(0, lastSpace + 1)}${done} `
  }

  // The run of plain words at the end of the line is the payee being typed.
  const tokens = tokenize(input, ctx.today)
  let start = tokens.length
  while (start > 0 && tokens[start - 1]?.kind === "word") start--
  const run = tokens.slice(start).map((t) => t.text)
  if (run.length === 0) return undefined
  const partial = run.join(" ").toLowerCase()
  const names = [...ctx.sources.map((s) => s.name), ...ctx.payees.expense, ...ctx.payees.income]
  const match = names.find((n) => n.toLowerCase().startsWith(partial) && n.length > partial.length)
  if (!match) return undefined
  // Replace the typed run (which sits at the very end of the line) with the full name.
  let cut = input.length
  for (let i = run.length - 1; i >= 0; i--) cut = input.lastIndexOf(run[i] ?? "", cut - 1)
  return `${input.slice(0, cut)}${match} `
}
