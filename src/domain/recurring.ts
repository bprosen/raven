import { addDays, daysInMonth, parseISODate, toISODate } from "./dates"
import type { Cents, Frequency, ISODate, RecurringRule, Transaction } from "./types"

export const FREQUENCIES: readonly Frequency[] = ["weekly", "biweekly", "monthly", "quarterly", "yearly"]

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  weekly: "Weekly",
  biweekly: "Every 2 weeks",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
}

/** Average occurrences per month, used for monthly-equivalent cost. */
const PER_MONTH: Record<Frequency, number> = {
  weekly: 52 / 12,
  biweekly: 26 / 12,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
}

export const monthlyEquivalent = (rule: Pick<RecurringRule, "amount" | "frequency">): Cents =>
  Math.round(rule.amount * PER_MONTH[rule.frequency])

/** Same day-of-month as the anchor, clamped to the month's length (Jan 31 → Feb 28). */
function monthlyDate(anchor: Date, year: number, monthIndex: number): ISODate {
  const key = `${year}-${String(monthIndex + 1).padStart(2, "0")}`
  const day = Math.min(anchor.getDate(), daysInMonth(key))
  return toISODate(new Date(year, monthIndex, day))
}

/** All dates the rule fires on within [from, to] (inclusive). */
export function occurrences(rule: RecurringRule, from: ISODate, to: ISODate): ISODate[] {
  if (!rule.active) return []
  const end = rule.endDate && rule.endDate < to ? rule.endDate : to
  if (end < from || rule.startDate > end) return []

  const out: ISODate[] = []
  const start = parseISODate(rule.startDate)

  if (rule.frequency === "weekly" || rule.frequency === "biweekly") {
    const step = rule.frequency === "weekly" ? 7 : 14
    let d = rule.startDate
    if (d < from) {
      const gap = Math.floor((parseISODate(from).getTime() - start.getTime()) / 86_400_000)
      d = addDays(rule.startDate, Math.floor(gap / step) * step)
      // DST can shift the computed day by one; nudge forward until inside the range
      while (d < from) d = addDays(d, step)
    }
    for (; d <= end; d = addDays(d, step)) out.push(d)
    return out
  }

  const stepMonths = rule.frequency === "monthly" ? 1 : rule.frequency === "quarterly" ? 3 : 12
  for (let i = 0; ; i += stepMonths) {
    const totalMonth = start.getMonth() + i
    const date = monthlyDate(start, start.getFullYear() + Math.floor(totalMonth / 12), totalMonth % 12)
    if (date > end) break
    if (date >= from) out.push(date)
  }
  return out
}

export function nextOccurrence(rule: RecurringRule, after: ISODate): ISODate | null {
  return occurrences(rule, after, addDays(after, 400))[0] ?? null
}

/**
 * Materializes rule occurrences as transactions, skipping any that were
 * already posted (same rule + date).
 */
export function materialize(
  rules: RecurringRule[],
  existing: Transaction[],
  from: ISODate,
  to: ISODate,
  makeId: () => string,
): Transaction[] {
  const posted = new Set(existing.filter((t) => t.recurringId).map((t) => `${t.recurringId}|${t.date}`))
  return rules.flatMap((rule) =>
    occurrences(rule, from, to)
      .filter((date) => !posted.has(`${rule.id}|${date}`))
      .map((date) => ({
        id: makeId(),
        date,
        amount: rule.amount,
        type: rule.type,
        categoryId: rule.categoryId,
        payee: rule.name,
        tags: ["recurring"],
        recurringId: rule.id,
        ...(rule.accountId ? { accountId: rule.accountId } : {}),
      })),
  )
}
