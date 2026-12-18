import { describe, expect, it } from "vitest"
import {
  averageByCategory,
  budgetRows,
  byCategory,
  monthlySeries,
  ruleComparison,
  spendingPace,
  totals,
  totalsThroughDay,
  zeroBased,
} from "./calc"
import { defaultCategories } from "./seed"
import type { Transaction } from "./types"

const categories = defaultCategories()
let n = 0
const tx = (date: string, amount: number, categoryId: string, type: Transaction["type"] = "expense"): Transaction => ({
  id: `t${n++}`,
  date,
  amount: amount * 100,
  type,
  categoryId,
  payee: "",
  tags: [],
})

const txs = [
  tx("2026-11-01", 4000, "cat-salary", "income"),
  tx("2026-11-01", 1500, "cat-rent"),
  tx("2026-11-03", 300, "cat-groceries"),
  tx("2026-11-05", 200, "cat-dining"),
  tx("2026-11-06", 600, "cat-invest"),
  tx("2026-10-01", 4000, "cat-salary", "income"),
  tx("2026-10-02", 2000, "cat-rent"),
]

describe("totals", () => {
  it("splits outflow into 50/30/20 buckets", () => {
    const t = totals(
      txs.filter((t) => t.date.startsWith("2026-11")),
      categories,
    )
    expect(t.income).toBe(4000_00)
    expect(t.needs).toBe(1800_00)
    expect(t.wants).toBe(200_00)
    expect(t.savings).toBe(600_00)
    expect(t.spending).toBe(2000_00)
    expect(t.net).toBe(1400_00)
    // savings rate counts everything not consumed, including transfers
    expect(t.savingsRate).toBe(0.5)
  })

  it("returns zero rate without income", () => {
    expect(totals([tx("2026-11-01", 10, "cat-dining")], categories).savingsRate).toBe(0)
  })
})

describe("monthlySeries", () => {
  it("returns one point per month including empty ones", () => {
    const s = monthlySeries(txs, categories, "2026-11", 3)
    expect(s.map((p) => p.month)).toEqual(["2026-09", "2026-10", "2026-11"])
    expect(s[0]?.income).toBe(0)
    expect(s[1]?.needs).toBe(2000_00)
  })
})

describe("budgetRows", () => {
  it("flags over, near and under budget", () => {
    const data = {
      categories,
      transactions: txs,
      budgets: { "2026-11": { "cat-rent": 1500_00, "cat-groceries": 1000_00, "cat-dining": 150_00 } },
    }
    const rows = budgetRows(data, "2026-11", "2026-11-30")
    const get = (id: string) => rows.find((r) => r.category.id === id)
    expect(get("cat-dining")?.status).toBe("over")
    expect(get("cat-rent")?.status).toBe("full") // exactly 100%
    expect(get("cat-groceries")?.status).toBe("under")
    expect(get("cat-groceries")?.remaining).toBe(700_00)
  })

  it("projects spend from the month's pace", () => {
    const data = { categories, transactions: txs, budgets: { "2026-11": { "cat-groceries": 500_00 } } }
    const row = budgetRows(data, "2026-11", "2026-11-15").find((r) => r.category.id === "cat-groceries")
    expect(row?.projected).toBe(600_00) // 300 spent at the halfway mark
    expect(row?.status).toBe("near")
  })

  it("does not extrapolate recurring charges", () => {
    const fixed = { ...tx("2026-11-01", 90, "cat-transport"), recurringId: "rec-transit" }
    const data = { categories, transactions: [fixed], budgets: { "2026-11": { "cat-transport": 160_00 } } }
    const row = budgetRows(data, "2026-11", "2026-11-03").find((r) => r.category.id === "cat-transport")
    expect(row?.projected).toBe(90_00)
    expect(row?.status).toBe("under")
  })

  it("treats a fully funded savings category as good", () => {
    const data = { categories, transactions: txs, budgets: { "2026-11": { "cat-invest": 600_00 } } }
    expect(budgetRows(data, "2026-11", "2026-11-30").find((r) => r.category.id === "cat-invest")?.status).toBe("funded")
  })

  it("marks spending without a budget", () => {
    const data = { categories, transactions: txs, budgets: { "2026-11": { "cat-dining": 0 } } }
    expect(budgetRows(data, "2026-11", "2026-11-30").find((r) => r.category.id === "cat-dining")?.status).toBe(
      "unbudgeted",
    )
  })
})

describe("averageByCategory", () => {
  it("averages prior months, optionally month-to-date", () => {
    expect(averageByCategory(txs, "2026-11", 1).get("cat-rent")).toBe(2000_00)
    expect(averageByCategory(txs, "2026-11", 2).get("cat-rent")).toBe(1000_00)
    expect(averageByCategory(txs, "2026-11", 1, 1).get("cat-rent")).toBeUndefined()
  })

  it("averages income categories when asked", () => {
    const pay = {
      id: "p",
      date: "2026-10-15",
      amount: 3000_00,
      type: "income" as const,
      categoryId: "cat-salary",
      payee: "Job",
      tags: [],
    }
    expect(averageByCategory([pay], "2026-11", 1).get("cat-salary")).toBeUndefined()
    expect(averageByCategory([pay], "2026-11", 2, undefined, "income").get("cat-salary")).toBe(1500_00)
  })
})

describe("totalsThroughDay", () => {
  it("only counts transactions up to the given day", () => {
    expect(totalsThroughDay(txs, categories, "2026-11", 3).needs).toBe(1800_00)
    expect(totalsThroughDay(txs, categories, "2026-11", 1).needs).toBe(1500_00)
  })
})

describe("zeroBased", () => {
  it("computes what's left to assign", () => {
    const data = {
      categories: categories.map((c) => ({ ...c, defaultBudget: 0 })),
      transactions: txs,
      budgets: { "2026-11": { "cat-salary": 4500_00, "cat-rent": 1500_00, "cat-invest": 900_00 } },
    }
    const zb = zeroBased(data, "2026-11")
    expect(zb.expectedIncome).toBe(4500_00)
    expect(zb.budgeted).toBe(2400_00)
    expect(zb.toAssign).toBe(2100_00)
    expect(zb.byGroup.savings).toBe(900_00)
  })
})

describe("ruleComparison", () => {
  it("compares buckets with the target split", () => {
    const rows = ruleComparison({ needs: 2500_00, wants: 1000_00, savings: 500_00 }, 5000_00, {
      needs: 50,
      wants: 30,
      savings: 20,
    })
    expect(rows.map((r) => r.actual)).toEqual([0.5, 0.2, 0.1])
    expect(rows.map((r) => r.targetAmount)).toEqual([2500_00, 1500_00, 1000_00])
  })
})

describe("spendingPace", () => {
  it("accumulates spending and stops at today", () => {
    const data = {
      categories: categories.map((c) => ({ ...c, defaultBudget: 0 })),
      transactions: txs,
      budgets: { "2026-11": { "cat-rent": 3000_00 } },
    }
    const pace = spendingPace(data, "2026-11", "2026-11-05")
    expect(pace).toHaveLength(30)
    expect(pace[0]?.actual).toBe(1500_00)
    expect(pace[4]?.actual).toBe(2000_00) // savings transfers excluded
    expect(pace[5]?.actual).toBeNull()
    expect(pace[29]?.pace).toBe(3000_00)
    expect(pace[1]?.lastMonth).toBe(2000_00)
  })
})

describe("byCategory", () => {
  it("ranks categories by amount", () => {
    const ranked = byCategory(
      txs.filter((t) => t.date.startsWith("2026-11")),
      categories,
    )
    expect(ranked.map((r) => r.category.id)).toEqual(["cat-rent", "cat-invest", "cat-groceries", "cat-dining"])
  })
})
