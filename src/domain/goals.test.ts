import { describe, expect, it } from "vitest"
import { averageNeeds, emergencyCoverage, goalProgress, goalSaved, savedHistory } from "./goals"
import { defaultCategories } from "./seed"
import type { Goal, Transaction } from "./types"

const categories = defaultCategories()
let n = 0
const tx = (date: string, amount: number, categoryId = "cat-emergency"): Transaction => ({
  id: `t${n++}`,
  date,
  amount,
  type: "expense",
  categoryId,
  payee: "Bank",
  tags: [],
})
const goal = (patch: Partial<Goal> = {}): Goal => ({
  id: "g1",
  name: "Emergency fund",
  icon: "lifebuoy",
  color: "emerald",
  target: 10_000_00,
  saved: 1_000_00,
  startDate: "2026-06-01",
  categoryId: "cat-emergency",
  emergency: true,
  ...patch,
})

describe("goalSaved", () => {
  it("adds linked transfers from the start date to the opening balance", () => {
    const txs = [
      tx("2026-05-20", 500_00), // before start
      tx("2026-06-02", 300_00),
      tx("2026-07-02", 300_00),
      tx("2026-07-03", 99_00, "cat-dining"), // other category
      { ...tx("2026-07-04", 50_00), type: "income" as const },
    ]
    expect(goalSaved(goal(), txs)).toBe(1_600_00)
    expect(goalSaved(goal({ categoryId: undefined }), txs)).toBe(1_000_00)
  })
})

describe("goalProgress", () => {
  const txs = [tx("2026-08-02", 300_00), tx("2026-09-02", 300_00), tx("2026-10-02", 300_00), tx("2026-11-02", 200_00)]

  it("measures pace over the last 3 complete months and projects a finish", () => {
    const p = goalProgress(goal(), txs, "2026-11-10")
    expect(p.saved).toBe(2_100_00)
    expect(p.remaining).toBe(7_900_00)
    expect(p.thisMonth).toBe(200_00)
    expect(p.pace).toBe(300_00)
    expect(p.status).toBe("open")
    // 7,900 / 300 → 27 months including this one
    expect(p.eta).toBe("2029-01")
  })

  it("flags goals that won't make their deadline", () => {
    const behind = goalProgress(goal({ targetDate: "2027-04-30" }), txs, "2026-11-10")
    expect(behind.monthsLeft).toBe(6)
    expect(behind.needed).toBe(Math.ceil(7_900_00 / 6))
    expect(behind.status).toBe("behind")

    const ok = goalProgress(goal({ target: 2_500_00, targetDate: "2027-04-30" }), txs, "2026-11-10")
    expect(ok.status).toBe("on-track")

    expect(goalProgress(goal({ targetDate: "2026-10-01" }), txs, "2026-11-10").status).toBe("overdue")
    expect(goalProgress(goal({ target: 2_000_00 }), txs, "2026-11-10").status).toBe("done")
  })

  it("doesn't dilute the pace of a brand-new goal", () => {
    const p = goalProgress(goal({ startDate: "2026-10-01" }), txs, "2026-11-10")
    expect(p.pace).toBe(300_00) // only October counts
  })
})

describe("emergency coverage", () => {
  it("divides emergency savings by average monthly needs", () => {
    const txs = [
      tx("2026-09-05", 2_000_00, "cat-rent"),
      tx("2026-10-05", 2_000_00, "cat-rent"),
      tx("2026-11-05", 9_000_00, "cat-rent"), // current month excluded
      tx("2026-10-06", 500_00, "cat-dining"), // wants excluded
    ]
    expect(averageNeeds(txs, categories, "2026-11-10")).toBe(2_000_00)
    const c = emergencyCoverage([goal({ categoryId: undefined, saved: 6_000_00 })], txs, categories, "2026-11-10")
    expect(c.months).toBe(3)
    expect(emergencyCoverage([], txs, categories, "2026-11-10").saved).toBe(0)
  })
})

describe("savedHistory", () => {
  it("accumulates each goal month by month", () => {
    const txs = [tx("2026-06-02", 300_00), tx("2026-07-02", 300_00)]
    const h = savedHistory([goal()], txs, "2026-07", 3)
    expect(h.map((p) => p.g1)).toEqual([0, 1_300_00, 1_600_00])
  })
})
