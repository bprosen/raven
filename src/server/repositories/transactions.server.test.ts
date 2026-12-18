// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { Transaction } from "@/domain/types"
import type { DB } from "../db/client.server"
import { createTestDb } from "../test-db"
import { ensureDefaults } from "./budget-data.server"
import { deleteTransactions, insertTransactions, listTransactions, updateTransaction } from "./transactions.server"

const tx = (id: string, patch: Partial<Transaction> = {}): Transaction => ({
  id,
  date: "2026-11-01",
  amount: 12_34,
  type: "expense",
  categoryId: "cat-dining",
  payee: "Cafe",
  tags: ["coffee"],
  ...patch,
})

describe("transactions repository", () => {
  let db: DB
  let cleanup: () => void

  beforeEach(async () => {
    ;({ db, cleanup } = await createTestDb())
    await ensureDefaults(db) // categories must exist (foreign key)
  })
  afterEach(() => cleanup())

  it("round-trips domain objects, newest first", async () => {
    await insertTransactions(db, [tx("a"), tx("b", { date: "2026-11-05", note: "hi", recurringId: "rec-1" })])
    const list = await listTransactions(db)
    expect(list.map((t) => t.id)).toEqual(["b", "a"])
    expect(list[0]).toEqual(tx("b", { date: "2026-11-05", note: "hi", recurringId: "rec-1" }))
    // NULL columns come back as absent optional fields
    expect(list[1]).toEqual({ ...tx("a"), note: undefined, recurringId: undefined })
  })

  it("ignores duplicate ids so retries are safe", async () => {
    expect(await insertTransactions(db, [tx("a")])).toBe(1)
    expect(await insertTransactions(db, [tx("a"), tx("b")])).toBe(1)
    expect(await listTransactions(db)).toHaveLength(2)
  })

  it("handles large batches", async () => {
    const many = Array.from({ length: 450 }, (_, i) => tx(`t${i}`))
    expect(await insertTransactions(db, many)).toBe(450)
    expect(
      await deleteTransactions(
        db,
        many.map((t) => t.id),
      ),
    ).toBe(450)
  })

  it("updates fields and clears the note with an empty string", async () => {
    await insertTransactions(db, [tx("a", { note: "old" })])
    const updated = await updateTransaction(db, "a", { amount: 99_00, note: "" })
    expect(updated).toMatchObject({ amount: 99_00, note: undefined, payee: "Cafe" })
    expect(await updateTransaction(db, "missing", { amount: 1 })).toBeNull()
  })

  it("rejects unknown categories", async () => {
    await expect(insertTransactions(db, [tx("a", { categoryId: "nope" })])).rejects.toThrow()
  })

  it("deletes by id", async () => {
    await insertTransactions(db, [tx("a"), tx("b"), tx("c")])
    expect(await deleteTransactions(db, ["a", "c", "zzz"])).toBe(2)
    expect((await listTransactions(db)).map((t) => t.id)).toEqual(["b"])
  })
})
