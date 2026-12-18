/**
 * Export files: data as JSON, wrapped with a format marker and version so
 * imports can tell a Raven file from any other.
 *
 * An export is either a full backup (every kind of data, all time) or a
 * partial export (chosen kinds of data, optionally limited to a period). The
 * file records which, so importing needs no choices: a full backup replaces
 * everything and a partial export is merged in (see `mergeExport`).
 *
 * Version 1 files (full backups from before partial exports) still import.
 */
import { z } from "zod"
import { formatFullDate, monthOf } from "./dates"
import {
  accountSchema,
  budgetDataSchema,
  categorySchema,
  goalSchema,
  incomeSourceSchema,
  isoDateSchema,
  monthlyBudgetsSchema,
  recurringRuleSchema,
  settingsSchema,
  transactionSchema,
  transferSchema,
} from "./schemas"
import { UNCATEGORIZED } from "./seed"
import type { BudgetData, ISODate, TxType } from "./types"

export const BACKUP_VERSION = 2
const READABLE_VERSIONS: unknown[] = [1, BACKUP_VERSION]

/** The kinds of data an export can hold, in the order the export dialog lists them. */
export const SECTIONS = [
  "transactions",
  "transfers",
  "budgets",
  "sources",
  "recurring",
  "goals",
  "categories",
  "accounts",
  "settings",
] as const
export type Section = (typeof SECTIONS)[number]

/** Sections whose records carry a date or month, so a period limits them. */
export const DATED_SECTIONS: readonly Section[] = ["transactions", "transfers", "budgets"]

/** Which transactions an export takes. */
export type TxKind = "all" | TxType

/** Inclusive bounds; an unset bound is open. */
export interface Period {
  from?: ISODate
  to?: ISODate
}

export interface ExportOptions extends Period {
  sections: readonly Section[]
  txKind: TxKind
}

export interface PartialScope extends Period {
  kind: "partial"
  sections: Section[]
  txKind: TxKind
}

/** What a partial export holds: its chosen sections, plus the categories and accounts they refer to. */
export type ExportedData = Partial<BudgetData>

interface Envelope {
  app: "raven"
  version: typeof BACKUP_VERSION
  exportedAt: string
}
export type FullBackup = Envelope & { scope: { kind: "full" }; data: BudgetData }
export type PartialExport = Envelope & { scope: PartialScope; data: ExportedData }
export type Backup = FullBackup | PartialExport

export const isPartialExport = (b: Backup): b is PartialExport => b.scope.kind === "partial"

const exportedDataSchema = z.object({
  categories: z.array(categorySchema).optional(),
  accounts: z.array(accountSchema).optional(),
  transfers: z.array(transferSchema).optional(),
  transactions: z.array(transactionSchema).optional(),
  recurring: z.array(recurringRuleSchema).optional(),
  sources: z.array(incomeSourceSchema).optional(),
  budgets: monthlyBudgetsSchema.optional(),
  goals: z.array(goalSchema).optional(),
  settings: settingsSchema.optional(),
}) satisfies z.ZodType<ExportedData>

const envelope = { app: z.literal("raven"), exportedAt: z.string() }
const v1Schema = z.object({ ...envelope, version: z.literal(1), data: budgetDataSchema })
const fullSchema = z.object({
  ...envelope,
  version: z.literal(BACKUP_VERSION),
  scope: z.object({ kind: z.literal("full") }),
  data: budgetDataSchema,
}) satisfies z.ZodType<FullBackup>
const partialSchema = z.object({
  ...envelope,
  version: z.literal(BACKUP_VERSION),
  scope: z.object({
    kind: z.literal("partial"),
    sections: z.array(z.enum(SECTIONS)).min(1),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
    txKind: z.enum(["all", "income", "expense"]),
  }),
  data: exportedDataSchema,
}) satisfies z.ZodType<PartialExport>

/** Every section, all time, every transaction: the export is a full backup. */
export const isFullExport = (o: ExportOptions) =>
  SECTIONS.every((s) => o.sections.includes(s)) && !o.from && !o.to && o.txKind === "all"

const inPeriod = ({ from, to }: Period, date: ISODate) => (!from || date >= from) && (!to || date <= to)
const monthInPeriod = ({ from, to }: Period, month: string) =>
  (!from || month >= monthOf(from)) && (!to || month <= monthOf(to))

/** The records `options` selects, plus the categories and accounts they use so the file stands on its own. */
function pick(data: BudgetData, options: ExportOptions): ExportedData {
  const has = (s: Section) => options.sections.includes(s)
  const out: ExportedData = {}
  if (has("transactions")) {
    out.transactions = data.transactions.filter(
      (t) => inPeriod(options, t.date) && (options.txKind === "all" || t.type === options.txKind),
    )
  }
  if (has("transfers")) out.transfers = data.transfers.filter((t) => inPeriod(options, t.date))
  if (has("budgets")) {
    out.budgets = Object.fromEntries(Object.entries(data.budgets).filter(([month]) => monthInPeriod(options, month)))
  }
  if (has("sources")) out.sources = data.sources
  if (has("recurring")) out.recurring = data.recurring
  if (has("goals")) out.goals = data.goals
  if (has("settings")) out.settings = data.settings
  const cats = usedCategories(out)
  const accts = usedAccounts(out)
  out.categories = data.categories.filter((c) => has("categories") || cats.has(c.id))
  out.accounts = data.accounts.filter((a) => has("accounts") || accts.has(a.id))
  return out
}

export function exportData(data: BudgetData, options: ExportOptions, exportedAt: Date): Backup {
  const head = { app: "raven", version: BACKUP_VERSION, exportedAt: exportedAt.toISOString() } as const
  if (isFullExport(options)) return { ...head, scope: { kind: "full" }, data }
  const { from, to, txKind } = options
  const scope: PartialScope = {
    kind: "partial",
    sections: SECTIONS.filter((s) => options.sections.includes(s)),
    txKind,
  }
  if (from) scope.from = from
  if (to) scope.to = to
  return { ...head, scope, data: pick(data, options) }
}

/** A full backup of everything. */
export const toBackup = (data: BudgetData, exportedAt: Date) =>
  exportData(data, { sections: SECTIONS, txKind: "all" }, exportedAt)

/** How many records a section holds (budget amounts count per month and category). */
export function countOf(data: ExportedData, section: Section): number {
  if (section === "budgets") {
    return Object.values(data.budgets ?? {}).reduce((n, byCat) => n + Object.keys(byCat).length, 0)
  }
  if (section === "settings") return data.settings ? 1 : 0
  return data[section]?.length ?? 0
}

/** How many records each section would export for a period and kind of transaction. */
export function countSections(data: BudgetData, filter: Period & { txKind: TxKind }): Record<Section, number> {
  const all = pick(data, { ...filter, sections: SECTIONS })
  const n = (s: Section) => countOf(all, s)
  return {
    transactions: n("transactions"),
    transfers: n("transfers"),
    budgets: n("budgets"),
    sources: n("sources"),
    recurring: n("recurring"),
    goals: n("goals"),
    categories: n("categories"),
    accounts: n("accounts"),
    settings: n("settings"),
  }
}

export const backupFileName = (backup: Backup, day: ISODate) =>
  backup.scope.kind === "full" ? `raven-backup-${day}.json` : `raven-export-${day}.json`

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; error: string }

/** Reads an export file's text, checking its shape and that every reference points at a record in the file. */
export function parseBackup(text: string): ParsedBackup {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, error: "That file isn't valid JSON." }
  }
  if (typeof json !== "object" || json === null || !("app" in json) || json.app !== "raven") {
    return { ok: false, error: "That file isn't a Raven export." }
  }
  if ("version" in json && !READABLE_VERSIONS.includes(json.version)) {
    return { ok: false, error: "That file was made by a different version of Raven." }
  }
  const backup = readBackup(json)
  if (!backup) return { ok: false, error: "That file is damaged or incomplete." }
  const error = referenceError(backup)
  return error ? { ok: false, error } : { ok: true, backup }
}

function readBackup(json: unknown): Backup | null {
  const v1 = v1Schema.safeParse(json)
  if (v1.success) return { ...v1.data, version: BACKUP_VERSION, scope: { kind: "full" } }
  const full = fullSchema.safeParse(json)
  if (full.success) return full.data
  const partial = partialSchema.safeParse(json)
  return partial.success ? partial.data : null
}

function referenceError({ scope, data }: Backup): string | null {
  if (scope.kind === "full") {
    const ids = new Set(data.categories?.map((c) => c.id))
    if (!Object.values(UNCATEGORIZED).every((id) => ids.has(id))) {
      return "That backup is missing the built-in Other income and Miscellaneous categories."
    }
  }
  const cats = missingCategories(data)
  if (cats.length > 0) return `That file refers to categories it doesn't include (${cats.join(", ")}).`
  const accts = missingAccounts(data)
  if (accts.length > 0) return `That file refers to accounts it doesn't include (${accts.join(", ")}).`
  return null
}

/** Category ids used by transactions, rules, sources, budgets or goals. */
function usedCategories(data: ExportedData): Set<string> {
  return new Set([
    ...(data.transactions ?? []).map((t) => t.categoryId),
    ...(data.recurring ?? []).map((r) => r.categoryId),
    ...(data.sources ?? []).map((s) => s.categoryId),
    ...Object.values(data.budgets ?? {}).flatMap((byCat) => Object.keys(byCat)),
    ...(data.goals ?? []).flatMap((g) => (g.categoryId ? [g.categoryId] : [])),
  ])
}

/** Account ids used by transactions, transfers, rules or sources. */
function usedAccounts(data: ExportedData): Set<string> {
  return new Set([
    ...[...(data.transactions ?? []), ...(data.recurring ?? []), ...(data.sources ?? [])].flatMap((x) =>
      x.accountId ? [x.accountId] : [],
    ),
    ...(data.transfers ?? []).flatMap((t) => [t.fromAccountId, t.toAccountId]),
  ])
}

/** Account ids used but not defined. */
export function missingAccounts(data: ExportedData): string[] {
  const known = new Set(data.accounts?.map((a) => a.id))
  return [...usedAccounts(data)].filter((id) => !known.has(id))
}

/** Category ids used but not defined. */
export function missingCategories(data: ExportedData): string[] {
  const known = new Set(data.categories?.map((c) => c.id))
  return [...usedCategories(data)].filter((id) => !known.has(id))
}

export interface MergeResult {
  data: BudgetData
  /** Records that weren't there before. */
  added: number
  /** Records that replaced ones with the same id. */
  updated: number
}

const newestFirst = (a: { date: string }, b: { date: string }) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)

/**
 * Merges a partial export into `current` by id, removing nothing. Records in the
 * sections the export chose replace ones with the same id; the rest are added.
 * Categories and accounts that only came along as references are added when
 * missing but never overwrite yours. Exported settings replace yours.
 */
export function mergeExport(current: BudgetData, file: PartialExport): MergeResult {
  const chosen = new Set<Section>(file.scope.sections)
  const { data } = file
  let added = 0
  let updated = 0

  const merge = <T extends { id: string }>(mine: T[], theirs: T[] | undefined, overwrite = true): T[] => {
    if (!theirs?.length) return mine
    const incoming = new Map(theirs.map((x) => [x.id, x]))
    const kept = mine.map((x) => {
      const next = incoming.get(x.id)
      if (!next || !overwrite) return x
      updated++
      return next
    })
    const known = new Set(mine.map((x) => x.id))
    const fresh = theirs.filter((x) => !known.has(x.id))
    added += fresh.length
    return [...kept, ...fresh]
  }

  const budgets = { ...current.budgets }
  for (const [month, byCat] of Object.entries(data.budgets ?? {})) {
    const mine = budgets[month] ?? {}
    for (const id of Object.keys(byCat)) {
      if (id in mine) updated++
      else added++
    }
    budgets[month] = { ...mine, ...byCat }
  }

  return {
    data: {
      categories: merge(current.categories, data.categories, chosen.has("categories")),
      accounts: merge(current.accounts, data.accounts, chosen.has("accounts")),
      transfers: [...merge(current.transfers, data.transfers)].sort(newestFirst),
      transactions: [...merge(current.transactions, data.transactions)].sort(newestFirst),
      recurring: merge(current.recurring, data.recurring),
      sources: merge(current.sources, data.sources),
      budgets,
      goals: merge(current.goals, data.goals),
      settings: data.settings ?? current.settings,
    },
    added,
    updated,
  }
}

const NOUNS: Record<Exclude<Section, "settings">, [one: string, many: string]> = {
  transactions: ["transaction", "transactions"],
  transfers: ["transfer", "transfers"],
  budgets: ["monthly budget amount", "monthly budget amounts"],
  sources: ["income source", "income sources"],
  recurring: ["recurring rule", "recurring rules"],
  goals: ["goal", "goals"],
  categories: ["category", "categories"],
  accounts: ["account", "accounts"],
}
const TX_NOUNS: Record<TxKind, [string, string]> = {
  all: NOUNS.transactions,
  income: ["income transaction", "income transactions"],
  expense: ["spending transaction", "spending transactions"],
}

const plural = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`

/** "a", "a and b", "a, b and c". */
export const joinList = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`

/** What a file holds, e.g. "12 income transactions and 1 income source, plus the 2 categories they use". */
export function describeBackup({ scope, data }: Backup): string {
  const chosen: readonly Section[] = scope.kind === "full" ? SECTIONS : scope.sections
  const txKind = scope.kind === "full" ? "all" : scope.txKind
  const parts: string[] = []
  for (const s of chosen) {
    const n = countOf(data, s)
    if (s === "settings") {
      if (scope.kind === "partial" && n > 0) parts.push("settings")
    } else if (n > 0) parts.push(plural(n, s === "transactions" ? TX_NOUNS[txKind] : NOUNS[s]))
  }
  if (scope.kind === "full") return parts.length ? joinList(parts) : "no records"
  const refs = (["categories", "accounts"] as const)
    .filter((s) => !chosen.includes(s) && countOf(data, s) > 0)
    .map((s) => plural(countOf(data, s), NOUNS[s]))
  const main = parts.length ? joinList(parts) : "no records"
  return refs.length ? `${main}, plus the ${joinList(refs)} they use` : main
}

/** The period an export covers, or null for all time. */
export function describePeriod({ from, to }: Period, locale: string): string | null {
  if (from && to) return `${formatFullDate(from, locale)} to ${formatFullDate(to, locale)}`
  if (from) return `from ${formatFullDate(from, locale)} on`
  if (to) return `up to ${formatFullDate(to, locale)}`
  return null
}
