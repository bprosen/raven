/**
 * Remembered payees: suggestions come from your own history, so there are no
 * rules to maintain. The category you've used most for a payee recently wins.
 */
import { findSource, usableCategory } from "./sources"
import type { Category, IncomeSource, Transaction, TxType } from "./types"

const key = (name: string) => name.trim().toLowerCase()

/** How many recent transactions with the payee to look at. */
const LOOKBACK = 10

/**
 * The category to suggest for a payee: the one used most often across its
 * last few transactions of this type (ties go to the most recent). Only
 * active categories of the right type are suggested.
 */
export function suggestCategory(
  transactions: readonly Transaction[],
  categories: readonly Category[],
  payee: string,
  type: TxType,
): string | undefined {
  const k = key(payee)
  if (!k) return undefined
  const usable = new Set(categories.filter((c) => c.type === type && !c.archived).map((c) => c.id))
  const recent = [...transactions]
    .filter((t) => t.type === type && key(t.payee) === k && usable.has(t.categoryId))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, LOOKBACK)
  const counts = new Map<string, number>()
  for (const t of recent) counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1)
  let best: string | undefined
  let bestCount = 0
  // `recent` is newest first, so on a tie the earlier (more recent) category stays.
  for (const t of recent) {
    const count = counts.get(t.categoryId) ?? 0
    if (count > bestCount) {
      best = t.categoryId
      bestCount = count
    }
  }
  return best
}

/** Distinct payees of this type, most recently used first, in their latest spelling. */
export function pastPayees(transactions: readonly Transaction[], type: TxType, limit = 50): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const newestFirst = [...transactions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  for (const t of newestFirst) {
    const k = key(t.payee)
    if (t.type !== type || !k || seen.has(k)) continue
    seen.add(k)
    out.push(t.payee.trim())
    if (out.length >= limit) break
  }
  return out
}

export interface PayeeSuggestion {
  categoryId: string
  /** A saved income source with this name, or past transactions with this payee. */
  reason: "source" | "history"
}

/**
 * The category to fill in for a payee: a saved income source's category for
 * income, otherwise the one used most with this payee recently.
 */
export function suggestForPayee(
  data: { transactions: readonly Transaction[]; categories: readonly Category[]; sources: readonly IncomeSource[] },
  payee: string,
  type: TxType,
): PayeeSuggestion | undefined {
  const source = type === "income" ? findSource(data.sources, payee) : undefined
  const fromSource = source ? usableCategory(source, data.categories) : undefined
  if (fromSource) return { categoryId: fromSource, reason: "source" }
  const fromHistory = suggestCategory(data.transactions, data.categories, payee, type)
  return fromHistory ? { categoryId: fromHistory, reason: "history" } : undefined
}
