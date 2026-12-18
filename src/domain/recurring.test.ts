import { describe, expect, it } from "vitest"
import { materialize, monthlyEquivalent, nextOccurrence, occurrences } from "./recurring"
import type { RecurringRule } from "./types"

const rule = (patch: Partial<RecurringRule>): RecurringRule => ({
  id: "r1",
  name: "Rent",
  amount: 100_00,
  type: "expense",
  categoryId: "cat-rent",
  frequency: "monthly",
  startDate: "2026-01-31",
  active: true,
  ...patch,
})

describe("occurrences", () => {
  it("clamps monthly rules to short months", () => {
    expect(occurrences(rule({}), "2026-01-01", "2026-04-30")).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ])
  })

  it("steps weekly and biweekly from the anchor", () => {
    const weekly = rule({ frequency: "weekly", startDate: "2026-11-02" })
    expect(occurrences(weekly, "2026-11-10", "2026-11-30")).toEqual(["2026-11-16", "2026-11-23", "2026-11-30"])
    const biweekly = rule({ frequency: "biweekly", startDate: "2026-11-02" })
    expect(occurrences(biweekly, "2026-11-01", "2026-11-30")).toEqual(["2026-11-02", "2026-11-16", "2026-11-30"])
  })

  it("handles quarterly and yearly", () => {
    expect(occurrences(rule({ frequency: "quarterly", startDate: "2026-01-15" }), "2026-01-01", "2026-12-31")).toEqual([
      "2026-01-15",
      "2026-04-15",
      "2026-07-15",
      "2026-10-15",
    ])
    expect(occurrences(rule({ frequency: "yearly", startDate: "2025-03-01" }), "2026-01-01", "2026-12-31")).toEqual([
      "2026-03-01",
    ])
  })

  it("respects end dates and inactive rules", () => {
    expect(occurrences(rule({ endDate: "2026-02-15" }), "2026-01-01", "2026-12-31")).toEqual(["2026-01-31"])
    expect(occurrences(rule({ active: false }), "2026-01-01", "2026-12-31")).toEqual([])
  })

  it("finds the next occurrence", () => {
    expect(nextOccurrence(rule({ startDate: "2026-01-01" }), "2026-11-08")).toBe("2026-12-01")
  })
})

describe("monthlyEquivalent", () => {
  it("normalizes frequencies", () => {
    expect(monthlyEquivalent({ amount: 1200_00, frequency: "yearly" })).toBe(100_00)
    expect(monthlyEquivalent({ amount: 12_00, frequency: "weekly" })).toBe(52_00)
  })
})

describe("materialize", () => {
  it("skips occurrences that were already posted", () => {
    let i = 0
    const makeId = () => `t${i++}`
    const r = rule({ startDate: "2026-01-01" })
    const first = materialize([r], [], "2026-01-01", "2026-02-28", makeId)
    expect(first.map((t) => t.date)).toEqual(["2026-01-01", "2026-02-01"])
    const again = materialize([r], first, "2026-01-01", "2026-03-31", makeId)
    expect(again.map((t) => t.date)).toEqual(["2026-03-01"])
    expect(again[0]).toMatchObject({ recurringId: "r1", amount: 100_00, categoryId: "cat-rent" })
  })
})
