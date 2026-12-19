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
 * account, and today / yesterday / a weekday / a date sets the day. Whatever
 * is left is the payee.
 */
import { addDays, parseISODate, toISODate, weekdayIndex } from "./dates"
import { parseMoney } from "./money"
import { pastPayees, suggestCategory } from "./payees"
import { findSource, usableCategory } from "./sources"
import type { Account, Category, Cents, IncomeSource, ISODate, Transaction, TxType } from "./types"

export interface QuickContext {
  today: ISODate
  categories: readonly Category[]
  accounts: readonly Account[]
  sources: readonly IncomeSource[]
  transactions: readonly Transaction[]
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
  /** Which parts the line spelled out, rather than left to defaults. */
  given: { type: boolean; date: boolean; account: boolean }
  /** Problems that stop it being saved, in plain words. */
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
const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
const WEEKDAY_NAMES = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]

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

/**
 * A date word or number, relative to `today`. Numbers are month first
 * (MM/DD/YYYY), and dates without a year never land in the future.
 */
export function parseDateWord(word: string, today: ISODate): ISODate | undefined {
  const w = word.toLowerCase()
  if (w === "today" || w === "tod") return today
  if (w === "yesterday" || w === "yday" || w === "yest") return addDays(today, -1)
  const weekday = w.length >= 3 ? WEEKDAYS.findIndex((d) => isWeekdayWord(w, d)) : -1
  if (weekday >= 0) {
    // The most recent one, counting today.
    const back = (weekdayIndex(today) - weekday + 7) % 7
    return addDays(today, -back)
  }
  const iso = ISO.exec(w)
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))
  const slash = SLASH.exec(w)
  if (slash) {
    const month = Number(slash[1])
    const day = Number(slash[2])
    if (slash[3]) {
      const y = Number(slash[3])
      return validDate(y < 100 ? 2000 + y : y, month, day)
    }
    const year = parseISODate(today).getFullYear()
    const thisYear = validDate(year, month, day)
    if (!thisYear) return undefined
    return thisYear > today ? validDate(year - 1, month, day) : thisYear
  }
  return undefined
}

/** "mon", "monday", "tues", "thurs"… but not "month" or "sunny". */
function isWeekdayWord(word: string, short: string): boolean {
  const full = WEEKDAY_NAMES[WEEKDAYS.indexOf(short)] ?? ""
  return full.startsWith(word)
}

type Token =
  | { kind: "amount"; text: string; cents: Cents; income: boolean }
  | { kind: "category"; text: string; query: string }
  | { kind: "account"; text: string; query: string }
  | { kind: "date"; text: string; date: ISODate }
  | { kind: "word"; text: string }

function tokenize(input: string, today: ISODate): Token[] {
  const out: Token[] = []
  let amountSeen = false
  let dateSeen = false
  for (const text of input.trim().split(/\s+/).filter(Boolean)) {
    if (!amountSeen && AMOUNT.test(text)) {
      const cents = parseMoney(text.replace(/^[+-]/, ""))
      if (cents !== null) {
        amountSeen = true
        out.push({ kind: "amount", text, cents, income: text.startsWith("+") })
        continue
      }
    }
    if (text.length > 1 && text.startsWith("#")) {
      out.push({ kind: "category", text, query: text.slice(1) })
      continue
    }
    if (text.length > 1 && text.startsWith("@")) {
      out.push({ kind: "account", text, query: text.slice(1) })
      continue
    }
    if (!dateSeen) {
      const date = parseDateWord(text, today)
      if (date) {
        dateSeen = true
        out.push({ kind: "date", text, date })
        continue
      }
    }
    out.push({ kind: "word", text })
  }
  return out
}

/** Reads one line of quick entry. Nothing is saved; check `problems` before adding it. */
export function parseQuickEntry(input: string, ctx: QuickContext): QuickEntry {
  const tokens = tokenize(input, ctx.today)
  const problems: string[] = []
  const active = ctx.categories.filter((c) => !c.archived)

  let amount: Cents | null = null
  let explicitIncome = false
  let date = ctx.today
  let dateGiven = false
  let tagged: Category | undefined
  let accountId: string | undefined
  const words: string[] = []

  for (const t of tokens) {
    if (t.kind === "amount") {
      amount = t.cents
      explicitIncome = t.income
    } else if (t.kind === "date") {
      date = t.date
      dateGiven = true
    } else if (t.kind === "category") {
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
  const type: TxType = explicitIncome || tagged?.type === "income" || (!tagged && source) ? "income" : "expense"
  const typeGiven = explicitIncome || tagged !== undefined || source !== undefined

  if (tagged && tagged.type !== type) {
    problems.push(`${tagged.name} is an ${tagged.type === "income" ? "income" : "expense"} category`)
    tagged = undefined
  }

  // Keep names consistent: a saved source's spelling, else the latest past spelling.
  const k = typed.toLowerCase()
  const payee =
    (type === "income" ? source?.name : undefined) ??
    pastPayees(ctx.transactions, type, 500).find((p) => p.toLowerCase() === k) ??
    typed

  let categoryId: string | undefined
  let categoryReason: CategoryReason | undefined
  if (tagged) {
    categoryId = tagged.id
    categoryReason = "tag"
  } else {
    const fromSource = type === "income" && source ? usableCategory(source, ctx.categories) : undefined
    const fromHistory = fromSource ? undefined : suggestCategory(ctx.transactions, ctx.categories, payee, type)
    categoryId = fromSource ?? fromHistory
    categoryReason = fromSource ? "source" : fromHistory ? "history" : undefined
  }

  if (amount === null) problems.unshift("Add an amount")
  else if (amount <= 0) problems.unshift("The amount must be more than zero")

  return {
    type,
    amount,
    payee,
    date,
    categoryId,
    categoryReason,
    accountId: accountId ?? (type === "income" ? source?.accountId : undefined),
    given: { type: typeGiven, date: dateGiven, account: accountId !== undefined },
    problems,
  }
}

/**
 * Lays a line over the fields it was typed on top of: only what the line
 * spells out changes. After adding a grocery run, typing "14 yesterday" keeps
 * the payee and category and changes just the amount and day.
 */
export function mergeQuickEntry(base: QuickFields, entry: QuickEntry): QuickFields {
  const payeeGiven = entry.payee !== ""
  const type = entry.given.type ? entry.type : payeeGiven ? "expense" : base.type
  const tagged = entry.categoryReason === "tag"
  const keepCategory = !tagged && !payeeGiven && type === base.type
  return {
    type,
    amount: entry.amount ?? base.amount,
    payee: payeeGiven ? entry.payee : base.payee,
    categoryId: keepCategory ? base.categoryId : (entry.categoryId ?? ""),
    categoryReason: keepCategory ? base.categoryReason : entry.categoryReason,
    date: entry.given.date ? entry.date : base.date,
    accountId: entry.given.account || entry.accountId ? entry.accountId : base.accountId,
  }
}

/**
 * Tab completion: finishes the word being typed. `#gro` becomes `#groceries`,
 * `@vi` becomes `@visa`, and trailing payee words become a payee you've used
 * before. Returns the whole new line, or undefined when there's nothing to add.
 */
export function completeQuickEntry(input: string, ctx: QuickContext): string | undefined {
  if (!input || /\s$/.test(input)) return undefined
  const lastSpace = input.lastIndexOf(" ")
  const last = input.slice(lastSpace + 1)
  const slug = (name: string) =>
    name
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "")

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
  const names = [
    ...ctx.sources.map((s) => s.name),
    ...pastPayees(ctx.transactions, "expense", 500),
    ...pastPayees(ctx.transactions, "income", 500),
  ]
  const match = names.find((n) => n.toLowerCase().startsWith(partial) && n.length > partial.length)
  if (!match) return undefined
  // Replace the typed run (which sits at the very end of the line) with the full name.
  let cut = input.length
  for (let i = run.length - 1; i >= 0; i--) cut = input.lastIndexOf(run[i] ?? "", cut - 1)
  return `${input.slice(0, cut)}${match} `
}
