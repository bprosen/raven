// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { generateDemoData } from "@/domain/seed"
import type { Goal, RecurringRule } from "@/domain/types"
import type { DB } from "../db/client.server"
import { createTestDb } from "../test-db"
import { ensureDefaults, loadBudgetData, replaceBudgetData } from "./budget-data.server"
import {
  deleteGoal,
  deleteRecurring,
  deleteSource,
  deleteTransfer,
  saveAccount,
  saveCategory,
  saveGoal,
  saveRecurring,
  saveSource,
  saveTransfer,
  setMonthlyBudget,
} from "./entities.server"

const goal: Goal = {
  id: "g-1",
  name: "Bike",
  icon: "car",
  color: "amber",
  target: 1_200_00,
  saved: 100_00,
  startDate: "2026-11-01",
  targetDate: "2027-05-01",
  categoryId: "cat-emergency",
}

describe("entity repositories", () => {
  let db: DB
  let cleanup: () => void

  beforeEach(async () => {
    ;({ db, cleanup } = await createTestDb())
    await ensureDefaults(db)
  })
  afterEach(() => cleanup())

  it("upserts and deletes goals", async () => {
    await saveGoal(db, goal)
    expect((await loadBudgetData(db)).goals).toEqual([goal])

    const { targetDate: _, ...noDate } = { ...goal, saved: 300_00 }
    await saveGoal(db, noDate)
    expect((await loadBudgetData(db)).goals).toEqual([noDate])

    expect(await deleteGoal(db, goal.id)).toBe(1)
    expect((await loadBudgetData(db)).goals).toEqual([])
  })

  it("adds accounts in order, edits them in place, and saves and deletes transfers", async () => {
    const checking = {
      id: "a-chk",
      name: "Checking",
      kind: "checking" as const,
      openingBalance: 500_00,
      openedOn: "2026-11-01",
    }
    const card = { id: "a-card", name: "Card", kind: "credit" as const, openingBalance: -90_00, openedOn: "2026-11-01" }
    await saveAccount(db, checking)
    await saveAccount(db, card)
    await saveAccount(db, { ...checking, name: "Everyday", archived: true })
    expect((await loadBudgetData(db)).accounts).toEqual([{ ...checking, name: "Everyday", archived: true }, card])

    const transfer = { id: "x-1", date: "2026-11-20", amount: 90_00, fromAccountId: "a-chk", toAccountId: "a-card" }
    await saveTransfer(db, transfer)
    await saveTransfer(db, { ...transfer, note: "Card payment" })
    expect((await loadBudgetData(db)).transfers).toEqual([{ ...transfer, note: "Card payment" }])
    expect(await deleteTransfer(db, transfer.id)).toBe(1)
    expect((await loadBudgetData(db)).transfers).toEqual([])
  })

  it("upserts and deletes income sources, clearing an amount that's removed", async () => {
    const source = { id: "s-1", name: "Acme Corp", categoryId: "cat-salary", amount: 4800_00 }
    await saveSource(db, source)
    expect((await loadBudgetData(db)).sources).toEqual([source])

    const { amount: _, ...noAmount } = { ...source, name: "Acme Corporation" }
    await saveSource(db, noAmount)
    expect((await loadBudgetData(db)).sources).toEqual([noAmount])

    expect(await deleteSource(db, source.id)).toBe(1)
    expect((await loadBudgetData(db)).sources).toEqual([])
  })

  it("adds categories at the end and edits them in place", async () => {
    const before = (await loadBudgetData(db)).categories
    await saveCategory(db, {
      id: "cat-pets",
      name: "Pets",
      icon: "paw",
      type: "expense",
      group: "needs",
      defaultBudget: 60_00,
    })
    const first = before[0]
    if (!first) throw new Error("expected default categories")
    await saveCategory(db, { ...first, name: "Paycheck" })
    const after = (await loadBudgetData(db)).categories
    expect(after).toHaveLength(before.length + 1)
    expect(after[0]?.name).toBe("Paycheck")
    expect(after.at(-1)?.id).toBe("cat-pets")
  })

  it("sets and clears monthly budget overrides", async () => {
    await setMonthlyBudget(db, "2026-11", "cat-dining", 250_00)
    await setMonthlyBudget(db, "2026-11", "cat-dining", 300_00)
    await setMonthlyBudget(db, "2026-11", "cat-rent", 1_600_00)
    expect((await loadBudgetData(db)).budgets).toEqual({ "2026-11": { "cat-dining": 300_00, "cat-rent": 1_600_00 } })
    await setMonthlyBudget(db, "2026-11", "cat-dining", null)
    expect((await loadBudgetData(db)).budgets).toEqual({ "2026-11": { "cat-rent": 1_600_00 } })
  })

  it("upserts and deletes recurring rules", async () => {
    const rule: RecurringRule = {
      id: "rec-1",
      name: "Gym",
      amount: 40_00,
      type: "expense",
      categoryId: "cat-health",
      frequency: "monthly",
      startDate: "2026-01-03",
      active: true,
    }
    await saveRecurring(db, rule)
    await saveRecurring(db, { ...rule, active: false, endDate: "2026-12-31" })
    expect((await loadBudgetData(db)).recurring).toEqual([{ ...rule, active: false, endDate: "2026-12-31" }])
    expect(await deleteRecurring(db, rule.id)).toBe(1)
    expect((await loadBudgetData(db)).recurring).toEqual([])
  })

  it("round-trips demo goals in order", async () => {
    const demo = generateDemoData()
    await replaceBudgetData(db, demo)
    expect((await loadBudgetData(db)).goals).toEqual(demo.goals)
  })
})
