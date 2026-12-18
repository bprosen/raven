import { beforeEach, describe, expect, it } from "vitest"
import { currentMonth } from "@/domain/dates"
import { emptyData } from "@/domain/seed"
import { useBudget } from "./budget-store"

const store = () => useBudget.getState()

describe("budget store", () => {
  beforeEach(() => store().clearAll())

  it("adds, updates and deletes transactions newest-first", () => {
    const a = store().addTransaction({
      date: "2026-01-01",
      amount: 100,
      type: "expense",
      categoryId: "cat-misc",
      payee: "A",
      tags: [],
    })
    store().addTransaction({
      date: "2026-02-01",
      amount: 200,
      type: "expense",
      categoryId: "cat-misc",
      payee: "B",
      tags: [],
    })
    expect(store().transactions.map((t) => t.payee)).toEqual(["B", "A"])
    store().updateTransaction(a.id, { date: "2026-03-01" })
    expect(store().transactions[0]?.payee).toBe("A")
    store().deleteTransactions([a.id])
    expect(store().transactions).toHaveLength(1)
  })

  it("posts recurring rules once", () => {
    store().hydrate({
      ...emptyData(),
      recurring: [
        {
          id: "rec-gym",
          name: "Gym",
          amount: 40_00,
          type: "expense",
          categoryId: "cat-health",
          frequency: "monthly",
          startDate: `${currentMonth()}-01`,
          active: true,
        },
      ],
    })
    expect(store().postRecurring(currentMonth())).toBe(1)
    expect(store().postRecurring(currentMonth())).toBe(0)
  })

  it("loads deterministic demo data", () => {
    store().loadDemo()
    const first = store().transactions.length
    store().loadDemo()
    expect(store().transactions.length).toBe(first)
    expect(first).toBeGreaterThan(100)
  })
})
