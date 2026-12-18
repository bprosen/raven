/**
 * Savings-goal calculations: progress, pace, deadlines and emergency-fund
 * coverage. Pure functions over domain data.
 */
import { categoryMap, sum } from "./calc"
import { addMonths, monthDiff, monthOf, monthRange } from "./dates"
import type { Category, Cents, Goal, ISODate, MonthKey, Transaction } from "./types"

/** Expense transactions that count toward a goal (its linked category, from its start date). */
export function goalContributions(goal: Goal, txs: Transaction[]): Transaction[] {
  if (!goal.categoryId) return []
  return txs.filter((t) => t.type === "expense" && t.categoryId === goal.categoryId && t.date >= goal.startDate)
}

export function goalSaved(goal: Goal, txs: Transaction[]): Cents {
  return goal.saved + sum(goalContributions(goal, txs).map((t) => t.amount))
}

export type GoalStatus = "done" | "on-track" | "behind" | "overdue" | "open"

export interface GoalProgress {
  goal: Goal
  saved: Cents
  remaining: Cents
  ratio: number
  /** Linked contributions dated in `month`. */
  thisMonth: Cents
  /** Average monthly linked contribution over the last 3 complete months. */
  pace: Cents
  /** Whole months left until the target date (current month counts), null without a date. */
  monthsLeft: number | null
  /** What you'd need to set aside each month to finish on time. */
  needed: Cents | null
  /** Month the goal finishes at the current pace, null if no pace. */
  eta: MonthKey | null
  status: GoalStatus
}

export function goalProgress(goal: Goal, txs: Transaction[], asOf: ISODate): GoalProgress {
  const contributions = goalContributions(goal, txs)
  const saved = goal.saved + sum(contributions.map((t) => t.amount))
  const remaining = Math.max(0, goal.target - saved)
  const month = monthOf(asOf)

  const thisMonth = sum(contributions.filter((t) => monthOf(t.date) === month).map((t) => t.amount))
  const recent = new Set(monthRange(addMonths(month, -1), 3))
  const startMonth = monthOf(goal.startDate)
  // Only average over months the goal existed for, so a new goal isn't diluted
  const paceMonths = [...recent].filter((m) => m >= startMonth).length
  const pace = paceMonths
    ? Math.round(sum(contributions.filter((t) => recent.has(monthOf(t.date))).map((t) => t.amount)) / paceMonths)
    : 0

  const monthsLeft = goal.targetDate ? Math.max(0, monthDiff(month, monthOf(goal.targetDate)) + 1) : null
  const needed = monthsLeft === null ? null : monthsLeft === 0 ? remaining : Math.ceil(remaining / monthsLeft)
  const eta = remaining === 0 ? month : pace > 0 ? addMonths(month, Math.ceil(remaining / pace) - 1) : null

  let status: GoalStatus = "open"
  if (remaining === 0) status = "done"
  else if (goal.targetDate && goal.targetDate < asOf) status = "overdue"
  else if (needed !== null) status = pace >= needed ? "on-track" : "behind"

  return {
    goal,
    saved,
    remaining,
    ratio: goal.target ? saved / goal.target : 0,
    thisMonth,
    pace,
    monthsLeft,
    needed,
    eta,
    status,
  }
}

/** Average monthly spending on needs over the `months` complete months before `asOf`'s month. */
export function averageNeeds(txs: Transaction[], categories: Category[], asOf: ISODate, months = 3): Cents {
  const cats = categoryMap(categories)
  const window = new Set(monthRange(addMonths(monthOf(asOf), -1), months))
  const seen = new Set<MonthKey>()
  let total = 0
  for (const t of txs) {
    const m = monthOf(t.date)
    if (t.type !== "expense" || !window.has(m) || cats.get(t.categoryId)?.group !== "needs") continue
    total += t.amount
    seen.add(m)
  }
  return seen.size ? Math.round(total / seen.size) : 0
}

export interface Coverage {
  saved: Cents
  monthlyNeeds: Cents
  /** Months of essential spending the emergency funds would cover. */
  months: number
}

export function emergencyCoverage(goals: Goal[], txs: Transaction[], categories: Category[], asOf: ISODate): Coverage {
  const saved = sum(goals.filter((g) => g.emergency && !g.archived).map((g) => goalSaved(g, txs)))
  const monthlyNeeds = averageNeeds(txs, categories, asOf)
  return { saved, monthlyNeeds, months: monthlyNeeds ? saved / monthlyNeeds : 0 }
}

/** Cumulative saved across goals at the end of each month (for the growth chart). */
export function savedHistory(goals: Goal[], txs: Transaction[], endMonth: MonthKey, count: number) {
  const months = monthRange(endMonth, count)
  return months.map((month) => {
    const point: Record<string, number | string> = { month }
    const upTo = txs.filter((t) => monthOf(t.date) <= month)
    for (const g of goals) {
      // The opening balance appears from the month the goal started
      point[g.id] = monthOf(g.startDate) <= month ? goalSaved(g, upTo) : 0
    }
    return point
  })
}
