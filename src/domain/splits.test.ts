import { describe, expect, it } from "vitest"
import { splitGroup, splitIsComplete, splitRemainder } from "./splits"
import type { Transaction } from "./types"

const tx = (id: string, splitId?: string): Transaction => ({
  id,
  date: "2026-11-01",
  amount: 100,
  type: "expense",
  categoryId: "c",
  payee: "Market",
  tags: [],
  ...(splitId ? { splitId } : {}),
})

describe("splits", () => {
  const txs = [tx("a", "s1"), tx("b", "s1"), tx("c"), tx("d", "s2")]

  it("finds every part of a split, or just the one transaction", () => {
    expect(splitGroup(txs, { id: "a", splitId: "s1" }).map((t) => t.id)).toEqual(["a", "b"])
    expect(splitGroup(txs, { id: "c" }).map((t) => t.id)).toEqual(["c"])
  })

  it("tracks what's left to assign", () => {
    expect(splitRemainder(100_00, [{ categoryId: "x", amount: 60_00 }])).toBe(40_00)
    expect(splitRemainder(100_00, [{ categoryId: "x", amount: 120_00 }])).toBe(-20_00)
  })

  it("is complete only with two or more parts that add up exactly", () => {
    const parts = [
      { categoryId: "x", amount: 60_00 },
      { categoryId: "y", amount: 40_00 },
    ]
    expect(splitIsComplete(100_00, parts)).toBe(true)
    expect(splitIsComplete(100_01, parts)).toBe(false)
    expect(splitIsComplete(100_00, [{ categoryId: "x", amount: 100_00 }])).toBe(false)
    expect(
      splitIsComplete(60_00, [
        { categoryId: "x", amount: 60_00 },
        { categoryId: "y", amount: 0 },
      ]),
    ).toBe(false)
  })
})
