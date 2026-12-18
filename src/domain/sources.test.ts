import { describe, expect, it } from "vitest"
import { findSource, recordedUnder, sortSources, sourceNameTaken, usableCategory } from "./sources"
import type { Category, IncomeSource, Transaction } from "./types"

const sources: IncomeSource[] = [
  { id: "s1", name: "Acme Corp", categoryId: "cat-salary", amount: 480_000 },
  { id: "s2", name: "Freelance design", categoryId: "cat-side" },
]

const cat = (id: string, patch: Partial<Category> = {}): Category => ({
  id,
  name: id,
  type: "income",
  group: null,
  defaultBudget: 0,
  icon: "coins",
  ...patch,
})

describe("income sources", () => {
  it("finds a source by name, ignoring case and spaces", () => {
    expect(findSource(sources, "  acme corp ")?.id).toBe("s1")
    expect(findSource(sources, "Acme")).toBeUndefined()
    expect(findSource(sources, "   ")).toBeUndefined()
  })

  it("treats a name as taken only by a different source", () => {
    expect(sourceNameTaken(sources, "ACME CORP")).toBe(true)
    expect(sourceNameTaken(sources, "Acme Corp", "s1")).toBe(false)
    expect(sourceNameTaken(sources, "Tutoring")).toBe(false)
  })

  it("sorts by name without changing the original", () => {
    const reversed = [...sources].reverse()
    expect(sortSources(reversed).map((s) => s.id)).toEqual(["s1", "s2"])
    expect(reversed[0]?.id).toBe("s2")
  })

  it("only offers a category that can still take income", () => {
    const source = sources[0]
    if (!source) throw new Error("fixture")
    expect(usableCategory(source, [cat("cat-salary")])).toBe("cat-salary")
    expect(usableCategory(source, [cat("cat-salary", { archived: true })])).toBeUndefined()
    expect(usableCategory(source, [cat("cat-salary", { type: "expense", group: "needs" })])).toBeUndefined()
    expect(usableCategory(source, [])).toBeUndefined()
  })
  it("finds income recorded under a name, not expenses with the same payee", () => {
    const tx = (id: string, payee: string, type: Transaction["type"]): Transaction => ({
      id,
      payee,
      type,
      date: "2026-11-01",
      amount: 100,
      categoryId: "c",
      tags: [],
    })
    const txs = [tx("a", "Acme Corp", "income"), tx("b", "acme corp ", "income"), tx("c", "Acme Corp", "expense")]
    expect(recordedUnder(txs, "ACME CORP").map((t) => t.id)).toEqual(["a", "b"])
  })
})
