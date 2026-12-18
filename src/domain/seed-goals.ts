/** Demo goals for generateDemoData, dated relative to the current month. */
import { addMonths, firstDay } from "./dates"
import { toCents } from "./money"
import type { Goal, ISODate, MonthKey } from "./types"

export function demoGoals(end: MonthKey, startDate: ISODate): Goal[] {
  const year = Number(end.slice(0, 4))
  return [
    {
      id: "goal-emergency",
      name: "Emergency fund",
      icon: "lifebuoy",
      color: "emerald",
      target: toCents(14_000),
      saved: toCents(4_600),
      startDate,
      categoryId: "cat-emergency",
      emergency: true,
    },
    {
      id: "goal-japan",
      name: "Japan trip",
      icon: "map",
      color: "rose",
      target: toCents(4_500),
      saved: toCents(1_650),
      startDate: firstDay(addMonths(end, -2)),
      targetDate: `${year + 1}-08-01`,
    },
    {
      id: "goal-laptop",
      name: "New laptop",
      icon: "laptop",
      color: "sky",
      target: toCents(2_200),
      saved: toCents(1_900),
      startDate: firstDay(addMonths(end, -4)),
      targetDate: `${year + 1}-01-31`,
    },
    {
      id: "goal-loan",
      name: "Student loan payoff",
      icon: "graduation",
      color: "violet",
      target: toCents(9_000),
      saved: toCents(2_000),
      startDate,
      categoryId: "cat-debt",
    },
  ]
}
