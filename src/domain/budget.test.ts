import { describe, expect, it } from "vitest"
import { budgetRows, carryInto } from "./budget"
import { defaultCategories } from "./seed"
import type { Category, Transaction } from "./types"

const dining = (patch: Partial<Category> = {}): Category => ({
  id: "cat-dining",
  name: "Dining out",
  type: "expense",
  group: "wants",
  defaultBudget: 100_00,
  icon: "utensils",
  ...patch,
})

const spend = (date: string, amount: number): Transaction => ({
  id: `${date}-${amount}`,
  date,
  amount,
  type: "expense",
  categoryId: "cat-dining",
  payee: "",
  tags: [],
})

describe("carry-over", () => {
  const transactions = [spend("2026-08-10", 60_00), spend("2026-09-12", 130_00), spend("2026-10-05", 20_00)]
  const data = { budgets: {}, transactions }

  it("is nothing for categories without carry-over", () => {
    expect(carryInto(data, dining(), "2026-11")).toBe(0)
  })

  it("adds each month's leftover from the start month, minus overspending", () => {
    const cat = dining({ rolloverFrom: "2026-08" })
    expect(carryInto(data, cat, "2026-08")).toBe(0)
    expect(carryInto(data, cat, "2026-09")).toBe(40_00) // 100 − 60
    expect(carryInto(data, cat, "2026-10")).toBe(10_00) // + (100 − 130)
    expect(carryInto(data, cat, "2026-11")).toBe(90_00) // + (100 − 20)
  })

  it("ignores spending before carry-over started", () => {
    expect(carryInto(data, dining({ rolloverFrom: "2026-10" }), "2026-11")).toBe(80_00)
  })

  it("uses each month's own budget, including overrides", () => {
    const withOverride = { ...data, budgets: { "2026-09": { "cat-dining": 200_00 } } }
    expect(carryInto(withOverride, dining({ rolloverFrom: "2026-08" }), "2026-10")).toBe(40_00 + 70_00)
  })

  it("never applies to income categories", () => {
    const salary = { ...dining({ rolloverFrom: "2026-01" }), type: "income" as const, group: null }
    expect(carryInto(data, salary, "2026-11")).toBe(0)
  })

  it("feeds into the month's budget rows", () => {
    const cat = dining({ rolloverFrom: "2026-08" })
    const categories = [...defaultCategories().filter((c) => c.id !== "cat-dining"), cat]
    const rows = budgetRows(
      { categories, budgets: {}, transactions: [...transactions, spend("2026-11-03", 150_00)] },
      "2026-11",
      "2026-11-30",
    )
    const row = rows.find((r) => r.category.id === "cat-dining")
    expect(row).toMatchObject({ budget: 100_00, carry: 90_00, available: 190_00, spent: 150_00, remaining: 40_00 })
    expect(row?.status).toBe("under")
  })
})
