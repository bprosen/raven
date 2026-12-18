import { describe, expect, it } from "vitest"
import { defaultCategories } from "./seed"
import type { Transaction } from "./types"
import { baselineFrom, investingHistory, milestones, monthlyRate, projectPortfolio, simulate, surplus } from "./whatif"

const categories = defaultCategories()
let n = 0
const tx = (date: string, amount: number, patch: Partial<Transaction> = {}): Transaction => ({
  id: `t${n++}`,
  date,
  amount,
  type: "expense",
  categoryId: "cat-dining",
  payee: "Cafe",
  tags: [],
  ...patch,
})

describe("savings simulator", () => {
  const b = { income: 5000_00, needs: 2500_00, wants: 1500_00 }

  it("computes surplus with cuts and extra income", () => {
    expect(surplus(b)).toBe(1000_00)
    expect(surplus(b, { cutNeeds: 0, cutWants: 0.2, extraIncome: 200_00 })).toBe(1500_00)
    expect(simulate(b, { cutNeeds: 0.1, cutWants: 0, extraIncome: 0 }, 3).at(-1)).toEqual({
      month: 3,
      baseline: 3000_00,
      scenario: 3750_00,
    })
  })

  it("starts from a balance and earns interest", () => {
    const pts = simulate(b, { cutNeeds: 0, cutWants: 0, extraIncome: 0 }, 12, { start: 10_000_00, apy: 0.04 })
    expect(pts[0]).toEqual({ month: 0, baseline: 10_000_00, scenario: 10_000_00 })
    // 10k grows ~4% plus 12k of deposits that earn a little interest
    expect(pts.at(-1)?.baseline).toBeGreaterThan(22_400_00 + 200_00)
    expect(pts.at(-1)?.baseline).toBeLessThan(22_700_00)
  })

  it("averages the baseline over months", () => {
    const base = baselineFrom(
      [
        tx("2026-10-01", 4000_00, { type: "income", categoryId: "cat-salary" }),
        tx("2026-10-02", 100_00),
        tx("2026-10-03", 500_00, { categoryId: "cat-emergency" }),
      ],
      categories,
      ["2026-09", "2026-10"],
    )
    expect(base).toEqual({ income: 2000_00, needs: 0, wants: 50_00 })
  })
})

describe("portfolio projection", () => {
  it("compounds monthly to the annual rate", () => {
    expect((1 + monthlyRate(0.07)) ** 12).toBeCloseTo(1.07)
    const pts = projectPortfolio({ start: 10_000_00, monthly: 0, annualReturn: 0.07, years: 10 })
    expect(pts).toHaveLength(121)
    expect(pts.at(-1)?.balance).toBe(Math.round(10_000_00 * 1.07 ** 10))
    expect(pts.at(-1)?.contributed).toBe(10_000_00)
  })

  it("adds contributions, raises them yearly and brackets a range", () => {
    const pts = projectPortfolio({
      start: 0,
      monthly: 100_00,
      annualReturn: 0,
      years: 2,
      contributionGrowth: 0.1,
      spread: 0.02,
    })
    // year 1: 12 × 100, year 2: 12 × 110
    expect(pts.at(-1)?.contributed).toBe(2520_00)
    expect(pts.at(-1)?.balance).toBe(2520_00)
    const [low, high] = pts.at(-1)?.range ?? [0, 0]
    expect(low).toBeLessThan(2520_00)
    expect(high).toBeGreaterThan(2520_00)
  })

  it("reports in today's money when inflation is given", () => {
    const pts = projectPortfolio({ start: 1000_00, monthly: 0, annualReturn: 0.03, years: 1, inflation: 0.03 })
    expect(pts.at(-1)?.balance).toBe(1000_00)
  })

  it("finds milestones", () => {
    const pts = projectPortfolio({ start: 0, monthly: 1000_00, annualReturn: 0, years: 2 })
    expect(milestones(pts, [5000_00, 100_000_00])).toEqual([
      { target: 5000_00, month: 5 },
      { target: 100_000_00, month: null },
    ])
  })

  it("prefills from investing transfers", () => {
    const txs = [
      tx("2026-08-02", 450_00, { categoryId: "cat-invest" }),
      tx("2026-09-02", 450_00, { categoryId: "cat-invest" }),
      tx("2026-10-02", 600_00, { categoryId: "cat-invest" }),
      tx("2026-10-02", 300_00, { categoryId: "cat-emergency" }),
    ]
    expect(investingHistory(txs, categories, ["2026-09", "2026-10"])).toEqual({ total: 1500_00, monthly: 525_00 })
  })
})
