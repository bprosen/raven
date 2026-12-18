/**
 * Pure budgeting calculations. Nothing here touches React or the store, so it
 * can be unit-tested and reused server-side later.
 */
import { budgetFor } from "./budget"
import { addMonths, daysInMonth, monthOf, monthRange } from "./dates"
import type {
  BudgetData,
  BudgetGroup,
  Category,
  Cents,
  ISODate,
  MonthKey,
  RuleSplit,
  Transaction,
  TxType,
} from "./types"

export const inMonth = (txs: Transaction[], month: MonthKey) => txs.filter((t) => monthOf(t.date) === month)

export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

// Budget rows and carry-over live in ./budget; re-exported so callers keep one import.
export { type BudgetRow, type BudgetStatus, budgetFor, budgetRows, carryInto } from "./budget"

export function categoryMap(categories: Category[]) {
  return new Map(categories.map((c) => [c.id, c]))
}

export interface Totals {
  income: Cents
  /** All outflows, including transfers to savings categories. */
  outflow: Cents
  needs: Cents
  wants: Cents
  savings: Cents
  /** Consumption only: needs + wants. */
  spending: Cents
  /** income - outflow: money not yet given a job. */
  net: Cents
  /** Share of income not consumed: (income - spending) / income. */
  savingsRate: number
}

export function totals(txs: Transaction[], categories: Category[]): Totals {
  const cats = categoryMap(categories)
  const t = { income: 0, outflow: 0, needs: 0, wants: 0, savings: 0 }
  for (const tx of txs) {
    if (tx.type === "income") {
      t.income += tx.amount
      continue
    }
    t.outflow += tx.amount
    const group = cats.get(tx.categoryId)?.group ?? "wants"
    t[group] += tx.amount
  }
  const spending = t.needs + t.wants
  return {
    ...t,
    spending,
    net: t.income - t.outflow,
    savingsRate: t.income > 0 ? (t.income - spending) / t.income : 0,
  }
}

export interface MonthPoint extends Totals {
  month: MonthKey
}

export function monthlySeries(
  txs: Transaction[],
  categories: Category[],
  endMonth: MonthKey,
  count: number,
): MonthPoint[] {
  const byMonth = new Map<MonthKey, Transaction[]>()
  for (const tx of txs) {
    const m = monthOf(tx.date)
    const list = byMonth.get(m)
    if (list) list.push(tx)
    else byMonth.set(m, [tx])
  }
  return monthRange(endMonth, count).map((month) => ({
    month,
    ...totals(byMonth.get(month) ?? [], categories),
  }))
}

/** Budget for a category in a month: explicit override, else the default. */
/** Totals for the first `day` days of a month (for like-for-like month-to-date comparisons). */
export function totalsThroughDay(txs: Transaction[], categories: Category[], month: MonthKey, day: number): Totals {
  return totals(
    inMonth(txs, month).filter((t) => Number(t.date.slice(8, 10)) <= day),
    categories,
  )
}

export interface ZeroBased {
  expectedIncome: Cents
  actualIncome: Cents
  budgeted: Cents
  /** The zero-based target: every unit of income gets a job, so this should be 0. */
  toAssign: Cents
  byGroup: Record<BudgetGroup, Cents>
}

export function zeroBased(
  data: Pick<BudgetData, "budgets" | "categories" | "transactions">,
  month: MonthKey,
): ZeroBased {
  const active = data.categories.filter((c) => !c.archived)
  const expectedIncome = sum(active.filter((c) => c.type === "income").map((c) => budgetFor(data, c, month)))
  const actualIncome = sum(
    inMonth(data.transactions, month)
      .filter((t) => t.type === "income")
      .map((t) => t.amount),
  )
  const byGroup: Record<BudgetGroup, Cents> = { needs: 0, wants: 0, savings: 0 }
  for (const c of active) {
    if (c.type === "expense" && c.group) byGroup[c.group] += budgetFor(data, c, month)
  }
  const budgeted = byGroup.needs + byGroup.wants + byGroup.savings
  const base = Math.max(expectedIncome, actualIncome)
  return { expectedIncome, actualIncome, budgeted, toAssign: base - budgeted, byGroup }
}

export interface RuleComparison {
  group: BudgetGroup
  target: number // share of income
  actual: number // share of income
  targetAmount: Cents
  actualAmount: Cents
}

/** Compares group outflows to the 50/30/20 (or custom) split of income. */
export function ruleComparison(amounts: Record<BudgetGroup, Cents>, income: Cents, rule: RuleSplit): RuleComparison[] {
  return (["needs", "wants", "savings"] as const).map((group) => ({
    group,
    target: rule[group] / 100,
    actual: income > 0 ? amounts[group] / income : 0,
    targetAmount: Math.round((income * rule[group]) / 100),
    actualAmount: amounts[group],
  }))
}

export interface PacePoint {
  day: number
  /** Cumulative spending (needs + wants) up to this day; null for future days. */
  actual: Cents | null
  /** Linear pace if the month's consumption budget were spent evenly. */
  pace: Cents
  /** Same day last month, cumulative. */
  lastMonth: Cents | null
}

export function spendingPace(
  data: Pick<BudgetData, "budgets" | "categories" | "transactions">,
  month: MonthKey,
  asOf: ISODate,
): PacePoint[] {
  const cats = categoryMap(data.categories)
  const isSpend = (t: Transaction) => t.type === "expense" && cats.get(t.categoryId)?.group !== "savings"
  const days = daysInMonth(month)
  const prev = addMonths(month, -1)
  const prevDays = daysInMonth(prev)
  const daily = new Array<number>(days + 1).fill(0)
  const prevDaily = new Array<number>(prevDays + 1).fill(0)
  for (const t of data.transactions) {
    if (!isSpend(t)) continue
    const m = monthOf(t.date)
    const day = Number(t.date.slice(8, 10))
    if (m === month) daily[day] = (daily[day] ?? 0) + t.amount
    else if (m === prev) prevDaily[day] = (prevDaily[day] ?? 0) + t.amount
  }
  const budget = sum(
    data.categories
      .filter((c) => c.type === "expense" && c.group !== "savings" && !c.archived)
      .map((c) => budgetFor(data, c, month)),
  )
  const lastDay = monthOf(asOf) === month ? Number(asOf.slice(8, 10)) : month < monthOf(asOf) ? days : 0
  let acc = 0
  let prevAcc = 0
  return Array.from({ length: days }, (_, i) => {
    const day = i + 1
    acc += daily[day] ?? 0
    if (day <= prevDays) prevAcc += prevDaily[day] ?? 0
    return {
      day,
      actual: day <= lastDay ? acc : null,
      pace: Math.round((budget * day) / days),
      lastMonth: day <= prevDays ? prevAcc : null,
    }
  })
}

export interface CategoryAmount {
  category: Category
  amount: Cents
  count: number
}

export function byCategory(
  txs: Transaction[],
  categories: Category[],
  type: "income" | "expense" = "expense",
): CategoryAmount[] {
  const cats = categoryMap(categories)
  const acc = new Map<string, { amount: number; count: number }>()
  for (const t of txs) {
    if (t.type !== type) continue
    const cur = acc.get(t.categoryId) ?? { amount: 0, count: 0 }
    cur.amount += t.amount
    cur.count += 1
    acc.set(t.categoryId, cur)
  }
  return [...acc.entries()]
    .flatMap(([id, v]) => {
      const category = cats.get(id)
      return category ? [{ category, ...v }] : []
    })
    .sort((a, b) => b.amount - a.amount)
}

/** Average monthly amount per category over the `count` months before `month`. */
export function averageByCategory(
  txs: Transaction[],
  month: MonthKey,
  count: number,
  /** Only count each month's first N days, for month-to-date comparisons. */
  throughDay?: number,
  /** Which direction to average: spending (default) or income. */
  type: TxType = "expense",
): Map<string, Cents> {
  const months = new Set(monthRange(addMonths(month, -1), count))
  const acc = new Map<string, number>()
  for (const t of txs) {
    if (t.type !== type || !months.has(monthOf(t.date))) continue
    if (throughDay !== undefined && Number(t.date.slice(8, 10)) > throughDay) continue
    acc.set(t.categoryId, (acc.get(t.categoryId) ?? 0) + t.amount)
  }
  return new Map([...acc].map(([k, v]) => [k, Math.round(v / count)]))
}

/** Simple percentage change, null when there's no base to compare against. */
export const change = (current: number, previous: number) =>
  previous === 0 ? null : (current - previous) / Math.abs(previous)
