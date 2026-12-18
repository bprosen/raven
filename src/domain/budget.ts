/**
 * Monthly budget rows: what each expense category had to spend this month,
 * what it spent, and where it's heading. Includes carry-over for categories
 * that roll leftovers forward.
 */
import { addMonths, monthOf, monthProgress } from "./dates"
import type { BudgetData, Category, Cents, ISODate, MonthKey } from "./types"

export function budgetFor(data: Pick<BudgetData, "budgets">, category: Category, month: MonthKey) {
  return data.budgets[month]?.[category.id] ?? category.defaultBudget
}

export type BudgetStatus = "under" | "near" | "full" | "over" | "unbudgeted" | "funded"

export interface BudgetRow {
  category: Category
  /** This month's budget as set (default or override). */
  budget: Cents
  /** Leftover carried in from earlier months (negative after overspending); 0 without carry-over. */
  carry: Cents
  /** budget + carry: what can be spent this month. */
  available: Cents
  spent: Cents
  remaining: Cents
  /** spent / available (can exceed 1). */
  ratio: number
  status: BudgetStatus
  /**
   * Projected spend by month end. Recurring (fixed) charges are taken as-is;
   * only variable spending is extrapolated at the current pace.
   */
  projected: Cents
}

export function budgetRows(
  data: Pick<BudgetData, "budgets" | "categories" | "transactions">,
  month: MonthKey,
  asOf: ISODate,
): BudgetRow[] {
  const txs = data.transactions.filter((t) => monthOf(t.date) === month)
  const progress = monthProgress(month, asOf)
  return data.categories
    .filter((c) => c.type === "expense" && !c.archived)
    .map((category) => {
      const budget = budgetFor(data, category, month)
      const carry = carryInto(data, category, month)
      const available = budget + carry
      let fixed = 0
      let variable = 0
      for (const t of txs) {
        if (t.categoryId !== category.id || t.type !== "expense") continue
        if (t.recurringId) fixed += t.amount
        else variable += t.amount
      }
      const spent = fixed + variable
      const ratio = available > 0 ? spent / available : spent > 0 ? Number.POSITIVE_INFINITY : 0
      const projected = progress > 0 && progress < 1 ? fixed + Math.round(variable / progress) : spent
      return {
        category,
        budget,
        carry,
        available,
        spent,
        remaining: available - spent,
        ratio,
        status: statusFor(category, available, spent, projected),
        projected,
      }
    })
}

function statusFor(category: Category, budget: Cents, spent: Cents, projected: Cents): BudgetStatus {
  // For savings, reaching the amount is the goal, not a warning.
  if (category.group === "savings") return budget > 0 && spent >= budget ? "funded" : "under"
  if (budget === 0) return spent > 0 ? "unbudgeted" : "under"
  if (spent > budget) return "over"
  if (spent === budget) return "full"
  if (spent / budget >= 0.9 || projected > budget) return "near"
  return "under"
}

/**
 * Leftover budget carried into `month` for a category with carry-over: each
 * month from `rolloverFrom` up to the one before adds its budget minus its
 * spending, so overspending reduces what carries forward.
 */
export function carryInto(
  data: Pick<BudgetData, "budgets" | "transactions">,
  category: Category,
  month: MonthKey,
): Cents {
  const from = category.rolloverFrom
  if (!from || category.type !== "expense" || month <= from) return 0
  const spent = new Map<MonthKey, Cents>()
  for (const t of data.transactions) {
    if (t.categoryId !== category.id || t.type !== "expense") continue
    const m = monthOf(t.date)
    if (m >= from && m < month) spent.set(m, (spent.get(m) ?? 0) + t.amount)
  }
  let carry = 0
  for (let m = from; m < month; m = addMonths(m, 1)) carry += budgetFor(data, category, m) - (spent.get(m) ?? 0)
  return carry
}
