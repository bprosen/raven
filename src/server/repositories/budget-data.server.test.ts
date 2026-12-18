// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { budgetDataSchema } from "@/domain/schemas"
import { emptyData, generateDemoData } from "@/domain/seed"
import type { DB } from "../db/client.server"
import { createTestDb } from "../test-db"
import { ensureDefaults, loadBudgetData, replaceBudgetData } from "./budget-data.server"
import { saveSettings } from "./settings.server"

describe("budget data repository", () => {
  let db: DB
  let cleanup: () => void

  beforeEach(async () => {
    ;({ db, cleanup } = await createTestDb())
  })
  afterEach(() => cleanup())

  it("bootstraps an empty database once", async () => {
    expect(await ensureDefaults(db)).toBe(true)
    expect(await ensureDefaults(db)).toBe(false)
    const data = await loadBudgetData(db)
    expect(data).toEqual(emptyData())
  })

  it("round-trips the full demo dataset", async () => {
    const demo = generateDemoData()
    demo.budgets = { "2026-11": { "cat-rent": 1600_00, "cat-dining": 250_00 } }
    demo.categories = demo.categories.map((c, i) => (i === 3 ? { ...c, archived: true } : c))
    await replaceBudgetData(db, demo)
    const loaded = await loadBudgetData(db)

    expect(loaded.categories).toEqual(demo.categories) // order preserved
    expect(loaded.budgets).toEqual(demo.budgets)
    expect(loaded.settings).toEqual(demo.settings)
    expect(loaded.recurring).toHaveLength(demo.recurring.length)
    expect(loaded.sources).toEqual(demo.sources)
    expect(loaded.accounts).toEqual(demo.accounts)
    const idOrder = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)
    // Same-day transfers have no defined order.
    expect([...loaded.transfers].sort(idOrder)).toEqual([...demo.transfers].sort(idOrder))
    expect(loaded.transactions.filter((t) => t.accountId)).toHaveLength(
      demo.transactions.filter((t) => t.accountId).length,
    )
    expect(loaded.transactions).toHaveLength(demo.transactions.length)
    expect(loaded.transactions.map((t) => t.date)).toEqual(demo.transactions.map((t) => t.date)) // newest first
    const byId = new Map(loaded.transactions.map((t) => [t.id, t]))
    for (const t of demo.transactions) expect(byId.get(t.id)).toMatchObject(t)
    // what the server returns must satisfy the same schema the server accepts
    expect(budgetDataSchema.safeParse(loaded).success).toBe(true)
  })

  it("saves a custom budget spread", async () => {
    await ensureDefaults(db)
    const settings = { ...emptyData().settings, rule: { needs: 60, wants: 20, savings: 20 } }
    await saveSettings(db, settings)
    expect((await loadBudgetData(db)).settings).toEqual(settings)
  })

  it("replaces everything atomically", async () => {
    await replaceBudgetData(db, generateDemoData())
    await replaceBudgetData(db, emptyData())
    const loaded = await loadBudgetData(db)
    expect(loaded.recurring).toEqual([])
    expect(loaded.sources).toEqual([])
    expect(loaded.accounts).toEqual([])
    expect(loaded.transfers).toEqual([])
    expect(loaded.transactions).toEqual([])
    expect(loaded.categories).toHaveLength(emptyData().categories.length)
  })
})
