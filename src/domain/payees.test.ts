import { describe, expect, it } from "vitest"
import { pastPayees, suggestCategory, suggestForPayee } from "./payees"
import { defaultCategories } from "./seed"
import type { Transaction } from "./types"

const categories = defaultCategories()
const tx = (date: string, payee: string, categoryId: string, type: Transaction["type"] = "expense"): Transaction => ({
  id: `${date}-${payee}-${categoryId}`,
  date,
  amount: 100,
  type,
  categoryId,
  payee,
  tags: [],
})

describe("payee suggestions", () => {
  it("suggests the category used most for a payee, ignoring case and spaces", () => {
    const txs = [
      tx("2026-11-01", "Corner market", "cat-groceries"),
      tx("2026-11-08", "corner market ", "cat-groceries"),
      tx("2026-11-15", "Corner Market", "cat-dining"),
    ]
    expect(suggestCategory(txs, categories, "CORNER MARKET", "expense")).toBe("cat-groceries")
  })

  it("breaks a tie with the most recent use", () => {
    const txs = [tx("2026-11-01", "Kiosk", "cat-dining"), tx("2026-11-20", "Kiosk", "cat-groceries")]
    expect(suggestCategory(txs, categories, "Kiosk", "expense")).toBe("cat-groceries")
  })

  it("only looks at recent history, so a changed habit wins", () => {
    const old = Array.from({ length: 8 }, (_, i) =>
      tx(`2025-01-${String(i + 1).padStart(2, "0")}`, "Gym", "cat-health"),
    )
    const recent = Array.from({ length: 10 }, (_, i) =>
      tx(`2026-06-${String(i + 1).padStart(2, "0")}`, "Gym", "cat-personal"),
    )
    expect(suggestCategory([...old, ...recent], categories, "Gym", "expense")).toBe("cat-personal")
  })

  it("ignores other types, archived categories and unknown payees", () => {
    const archived = categories.map((c) => (c.id === "cat-dining" ? { ...c, archived: true } : c))
    const txs = [tx("2026-11-01", "Cafe", "cat-dining"), tx("2026-11-02", "Acme", "cat-salary", "income")]
    expect(suggestCategory(txs, archived, "Cafe", "expense")).toBeUndefined()
    expect(suggestCategory(txs, categories, "Acme", "expense")).toBeUndefined()
    expect(suggestCategory(txs, categories, "Nobody", "expense")).toBeUndefined()
    expect(suggestCategory(txs, categories, "  ", "expense")).toBeUndefined()
  })

  it("lists past payees newest first, once each, in their latest spelling", () => {
    const txs = [
      tx("2026-11-01", "corner market", "cat-groceries"),
      tx("2026-11-05", "Cafe", "cat-dining"),
      tx("2026-11-09", "Corner Market", "cat-groceries"),
      tx("2026-11-10", "Acme", "cat-salary", "income"),
      tx("2026-11-11", "", "cat-misc"),
    ]
    expect(pastPayees(txs, "expense")).toEqual(["Corner Market", "Cafe"])
    expect(pastPayees(txs, "expense", 1)).toEqual(["Corner Market"])
  })
})

describe("suggestForPayee", () => {
  const sources = [{ id: "src-acme", name: "Acme payroll", categoryId: "cat-salary" }]
  const transactions = [
    tx("2026-11-01", "Corner market", "cat-groceries"),
    tx("2026-11-02", "Acme payroll", "cat-side", "income"),
  ]

  it("prefers a saved income source's category for income", () => {
    expect(suggestForPayee({ transactions, categories, sources }, "acme payroll", "income")).toEqual({
      categoryId: "cat-salary",
      reason: "source",
    })
  })

  it("falls back to past transactions, and ignores sources for spending", () => {
    expect(suggestForPayee({ transactions, categories, sources }, "Corner market", "expense")).toEqual({
      categoryId: "cat-groceries",
      reason: "history",
    })
    expect(suggestForPayee({ transactions, categories, sources: [] }, "Acme payroll", "income")).toEqual({
      categoryId: "cat-side",
      reason: "history",
    })
    expect(suggestForPayee({ transactions, categories, sources }, "Nobody", "expense")).toBeUndefined()
  })
})
