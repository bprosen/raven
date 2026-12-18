import type { Category, IncomeSource, Transaction } from "./types"

const key = (name: string) => name.trim().toLowerCase()

/** The source with this name, ignoring case and surrounding spaces. */
export function findSource(sources: readonly IncomeSource[], name: string): IncomeSource | undefined {
  const k = key(name)
  return k ? sources.find((s) => key(s.name) === k) : undefined
}

/** True when another source already uses this name. */
export function sourceNameTaken(sources: readonly IncomeSource[], name: string, exceptId?: string): boolean {
  const match = findSource(sources, name)
  return match !== undefined && match.id !== exceptId
}

/** Sources sorted by name, for pickers. */
export function sortSources(sources: readonly IncomeSource[]): IncomeSource[] {
  return [...sources].sort((a, b) => a.name.localeCompare(b.name))
}

/** The source's category if it can still take new income (exists, is income, not archived). */
export function usableCategory(source: IncomeSource, categories: readonly Category[]): string | undefined {
  const cat = categories.find((c) => c.id === source.categoryId)
  return cat && cat.type === "income" && !cat.archived ? cat.id : undefined
}

/** Income transactions recorded under this name (ignoring case and spaces). */
export function recordedUnder(transactions: readonly Transaction[], name: string): Transaction[] {
  const k = key(name)
  return transactions.filter((t) => t.type === "income" && key(t.payee) === k)
}
