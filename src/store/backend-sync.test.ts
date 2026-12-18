import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { exportData, isPartialExport } from "@/domain/backup"
import { emptyData } from "@/domain/seed"
import { type BudgetBackend, memoryBackend } from "./backend"
import { selectData, setBackend, useBudget, useSync, whenSaved } from "./budget-store"

/** Records every backend call so we can assert the store persists each action. */
function recordingBackend(overrides: Partial<BudgetBackend> = {}) {
  const calls: [string, ...unknown[]][] = []
  const backend = Object.fromEntries(
    Object.keys(memoryBackend).map((key) => [
      key,
      vi.fn(async (...args: unknown[]) => {
        calls.push([key, ...args])
        return key === "load" ? null : undefined
      }),
    ]),
  ) as unknown as BudgetBackend
  return { backend: { ...backend, ...overrides }, calls }
}

const store = () => useBudget.getState()
const flush = () => new Promise((r) => setTimeout(r, 0))

const draft = {
  date: "2026-11-01",
  amount: 500,
  type: "expense" as const,
  categoryId: "cat-dining",
  payee: "Cafe",
  tags: [],
}

describe("store ↔ backend sync", () => {
  beforeEach(async () => {
    await whenSaved()
    setBackend(memoryBackend)
    store().hydrate(emptyData())
  })
  afterEach(async () => {
    await whenSaved()
    setBackend(memoryBackend)
    vi.restoreAllMocks()
  })

  it("saves accounts and transfers through the backend", async () => {
    const { backend, calls } = recordingBackend()
    setBackend(backend)
    const a = store().saveAccount({ name: " Checking ", kind: "checking", openingBalance: 0, openedOn: "2026-11-01" })
    const b = store().saveAccount({ name: "Card", kind: "credit", openingBalance: 0, openedOn: "2026-11-01" })
    expect(a.name).toBe("Checking")
    const t = store().saveTransfer({
      date: "2026-11-02",
      amount: 50_00,
      fromAccountId: a.id,
      toAccountId: b.id,
      note: " ",
    })
    expect(t.note).toBeUndefined()
    store().saveAccount({ ...a, archived: true })
    expect(store().accounts.map((x) => x.id)).toEqual([a.id, b.id])
    expect(store().deleteTransfer(t.id)?.amount).toBe(50_00)
    await whenSaved()
    expect(calls.map((c) => c[0])).toEqual([
      "saveAccount",
      "saveAccount",
      "saveTransfer",
      "saveAccount",
      "deleteTransfer",
    ])
  })

  it("replaces a transaction with split parts in order: delete, then create", async () => {
    const { backend, calls } = recordingBackend()
    setBackend(backend)
    const tx = store().addTransaction(draft)
    const parts = store().replaceTransactions(
      [tx.id],
      [
        { ...draft, amount: 300, splitId: "s-1" },
        { ...draft, amount: 200, categoryId: "cat-groceries", splitId: "s-1" },
      ],
    )
    expect(
      store()
        .transactions.map((t) => t.amount)
        .sort(),
    ).toEqual([200, 300])
    expect(parts.every((p) => p.splitId === "s-1")).toBe(true)
    await whenSaved()
    expect(calls.map((c) => c[0])).toEqual(["createTransactions", "deleteTransactions", "createTransactions"])
  })

  it("clears a transaction's account with an empty accountId", async () => {
    const tx = store().addTransaction({ ...draft, accountId: "a-1" })
    store().updateTransaction(tx.id, { accountId: "" })
    expect(store().transactions.find((t) => t.id === tx.id)).not.toHaveProperty("accountId")
  })

  it("saves, edits and deletes income sources through the backend", async () => {
    const { backend, calls } = recordingBackend()
    setBackend(backend)

    const source = store().saveSource({ name: "  Acme Corp ", categoryId: "cat-salary" })
    expect(source.name).toBe("Acme Corp")
    store().saveSource({ ...source, amount: 4800_00 })
    expect(store().sources).toEqual([{ ...source, amount: 4800_00 }])
    expect(store().deleteSource(source.id)?.amount).toBe(4800_00)
    expect(store().deleteSource(source.id)).toBeUndefined()
    expect(store().sources).toEqual([])

    await whenSaved()
    expect(calls.map((c) => c[0])).toEqual(["saveSource", "saveSource", "deleteSource"])
  })

  it("persists every kind of change through the backend", async () => {
    const { backend, calls } = recordingBackend()
    setBackend(backend)

    const tx = store().addTransaction(draft)
    store().updateTransaction(tx.id, { amount: 600 })
    store().deleteTransactions([tx.id])
    store().setRule({ needs: 60, wants: 25, savings: 15 })
    store().clearAll()

    await whenSaved()
    expect(calls.map((c) => c[0])).toEqual([
      "createTransactions",
      "updateTransaction",
      "deleteTransactions",
      "updateSettings",
      "replaceAll",
    ])
    expect(calls[0]?.[1]).toEqual([tx])
    expect(calls[1]).toEqual(["updateTransaction", tx.id, { amount: 600 }])
    expect(calls[3]?.[1]).toMatchObject({ rule: { needs: 60, wants: 25, savings: 15 } })
    expect(calls[4]?.[1]).toHaveProperty("transactions", [])
  })

  it("persists goals, categories, budgets and recurring rules", async () => {
    const { backend, calls } = recordingBackend()
    setBackend(backend)

    const goal = store().addGoal({
      name: "Trip",
      icon: "plane",
      color: "sky",
      target: 1000_00,
      saved: 0,
      startDate: "2026-11-01",
      targetDate: "2027-06-01",
    })
    store().updateGoal(goal.id, { targetDate: undefined })
    expect(store().goals[0]).not.toHaveProperty("targetDate")
    store().contributeToGoal(goal.id, 50_00)
    expect(store().goals[0]?.saved).toBe(50_00)
    const removed = store().deleteGoal(goal.id)
    if (removed) store().restoreGoal(removed)

    const cat = store().saveCategory({ name: "Pets", icon: "paw", type: "expense", group: "needs", defaultBudget: 0 })
    store().setBudget("2026-11", cat.id, 40_00)
    expect(store().budgets).toEqual({ "2026-11": { [cat.id]: 40_00 } })
    store().setBudget("2026-11", cat.id, null)
    expect(store().budgets).toEqual({})

    const rule = store().saveRecurring({
      name: "Vet plan",
      amount: 20_00,
      type: "expense",
      categoryId: cat.id,
      frequency: "monthly",
      startDate: "2026-11-01",
      active: true,
    })
    store().saveRecurring({ ...rule, active: false })
    store().deleteRecurring(rule.id)

    await whenSaved()
    expect(calls.map((c) => c[0])).toEqual([
      "saveGoal",
      "saveGoal",
      "saveGoal",
      "deleteGoal",
      "saveGoal",
      "saveCategory",
      "setMonthlyBudget",
      "setMonthlyBudget",
      "saveRecurring",
      "saveRecurring",
      "deleteRecurring",
    ])
    expect(store().recurring).toEqual([])
    expect(store().goals).toHaveLength(1)
  })

  it("merges a partial export into the data and saves the result", async () => {
    const { backend, calls } = recordingBackend()
    setBackend(backend)
    store().addTransaction(draft)
    store().setMonth("2026-01")
    await whenSaved()
    calls.length = 0

    const theirs = { ...emptyData(), transactions: [{ ...draft, id: "t-other", date: "2026-10-04" }] }
    const file = exportData(theirs, { sections: ["transactions"], txKind: "all" }, new Date())
    if (!isPartialExport(file)) throw new Error("expected a partial export")
    expect(store().mergeData(file)).toEqual({ added: 1, updated: 0 })
    expect(store().transactions.map((t) => t.date)).toEqual(["2026-11-01", "2026-10-04"])
    expect(store().month).toBe("2026-01")

    await whenSaved()
    expect(calls).toEqual([["replaceAll", selectData(store())]])
  })

  it("records contributions to a linked goal as savings transfers", () => {
    const goal = store().addGoal({
      name: "Rainy day",
      icon: "lifebuoy",
      color: "teal",
      target: 1000_00,
      saved: 0,
      startDate: "2026-01-01",
      categoryId: "cat-emergency",
    })
    store().contributeToGoal(goal.id, 75_00, "2026-11-02")
    expect(store().transactions[0]).toMatchObject({ amount: 75_00, categoryId: "cat-emergency", payee: "Rainy day" })
    expect(store().goals[0]?.saved).toBe(0)
  })

  it("restores deleted transactions with their original ids (undo)", async () => {
    const { backend, calls } = recordingBackend()
    const tx = store().addTransaction(draft)
    setBackend(backend)

    store().deleteTransactions([tx.id])
    expect(store().addTransactions([tx])).toBe(1)
    expect(store().addTransactions([tx])).toBe(0) // already present
    expect(store().transactions).toEqual([tx])
    await whenSaved()
    expect(calls.map((c) => c[0])).toEqual(["deleteTransactions", "createTransactions"])
  })

  it("clears a note when updated with an empty string", () => {
    const tx = store().addTransaction({ ...draft, note: "old" })
    store().updateTransaction(tx.id, { note: "" })
    expect(store().transactions[0]).not.toHaveProperty("note")
  })

  it("skips the backend for no-op changes", async () => {
    const { backend, calls } = recordingBackend()
    setBackend(backend)
    store().updateTransaction("missing", { amount: 1 })
    store().deleteTransactions(["missing"])
    await whenSaved()
    expect(calls).toEqual([])
  })

  it("reloads from the backend when a save fails", async () => {
    const load = vi.fn(async () => emptyData())
    const { backend } = recordingBackend({
      createTransactions: async () => {
        throw new Error("offline")
      },
      load,
    })
    setBackend(backend)
    vi.spyOn(console, "error").mockImplementation(() => {})

    store().addTransaction(draft)
    expect(store().transactions).toHaveLength(1) // optimistic
    await whenSaved()
    await flush()
    expect(load).toHaveBeenCalled()
    expect(store().transactions).toHaveLength(0) // rolled back to server state
  })

  it("sends writes in the order they happened, even when the first is slow", async () => {
    const order: string[] = []
    let release!: () => void
    const gate = new Promise<void>((r) => {
      release = r
    })
    const { backend } = recordingBackend({
      createTransactions: async () => {
        await gate
        order.push("create")
      },
      updateTransaction: async () => {
        order.push("update")
      },
    })
    setBackend(backend)

    const tx = store().addTransaction(draft)
    store().updateTransaction(tx.id, { amount: 900 })
    expect(useSync.getState()).toMatchObject({ status: "saving", pending: 2 })
    await flush()
    expect(order).toEqual([]) // the update waits for the create
    release()
    await whenSaved()
    expect(order).toEqual(["create", "update"])
    expect(useSync.getState().status).toBe("idle")
  })

  it("drops writes queued behind a failed one", async () => {
    const update = vi.fn(async () => {})
    const { backend } = recordingBackend({
      createTransactions: async () => {
        throw new Error("offline")
      },
      updateTransaction: update,
      load: async () => emptyData(),
    })
    setBackend(backend)
    vi.spyOn(console, "error").mockImplementation(() => {})

    const tx = store().addTransaction(draft)
    store().updateTransaction(tx.id, { amount: 900 })
    await whenSaved()
    expect(update).not.toHaveBeenCalled()
  })
})
