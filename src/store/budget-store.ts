/**
 * App state. All mutations go through these actions.
 *
 * Sync model: every action updates local state immediately (optimistic; ids are
 * generated here) and then hands the change to the active `BudgetBackend`
 * (see ./backend.ts) through a serial queue (./sync-queue.ts), so writes reach
 * the server in the order they happened. If a write fails, the queued writes
 * behind it are dropped, the user is told, and the store reloads from the
 * backend, so the UI never drifts from the database for long.
 */
import { toast } from "sonner"
import { create } from "zustand"
import { mergeExport } from "@/domain/backup"
import { addMonths, currentMonth, firstDay, lastDay, today } from "@/domain/dates"
import { materialize } from "@/domain/recurring"
import { emptyData, generateDemoData, UNCATEGORIZED } from "@/domain/seed"
import type { BudgetData, Category, IncomeSource, MonthKey, RecurringRule, Transaction } from "@/domain/types"
import { createAccountActions } from "./account-actions"
import { type BudgetBackend, memoryBackend } from "./backend"
import type { BudgetActions } from "./budget-actions"
import { byDateDesc, clean, newId } from "./helpers"
import { createSyncQueue, type SyncSnapshot } from "./sync-queue"

export { newId }

let backend: BudgetBackend = memoryBackend

/** Save status for the UI (kept apart from budget data so it never re-renders pages). */
export const useSync = create<SyncSnapshot>()(() => ({ status: "idle", pending: 0, savedAt: null }))

const queue = createSyncQueue({
  onChange: (snapshot) => useSync.setState(snapshot),
  onError: (label, error) => {
    console.error(`[backend] ${label} failed`, error)
    toast.error(`Couldn't save (${label})`, { description: "Reloading your data from the database." })
    void useBudget.getState().reload()
  },
})

/** Resolves once every change made so far has been written (or dropped after a failure). */
export const whenSaved = () => queue.flush()

/** Installs the persistence backend (the app uses serverBackend; tests keep memoryBackend). */
export function setBackend(next: BudgetBackend) {
  backend = next
}

export type { BudgetActions }

export type BudgetState = BudgetData & { month: MonthKey; hydrated: boolean } & BudgetActions

export const useBudget = create<BudgetState>()((set, get) => {
  /** Queues a write against the backend active right now; see the sync model above. */
  const persist = (label: string, op: (b: BudgetBackend) => Promise<void>) => {
    const target = backend
    queue.enqueue(label, () => op(target))
  }

  const replaceAll = (data: BudgetData) => {
    set({ ...data, month: currentMonth() })
    persist("replace data", (b) => b.replaceAll(data))
  }

  const insert = (created: Transaction[]) => {
    if (created.length === 0) return
    set((s) => ({ transactions: [...created, ...s.transactions].sort(byDateDesc) }))
    persist("add transactions", (b) => b.createTransactions(created))
  }

  return {
    ...emptyData(),
    month: currentMonth(),
    hydrated: false,
    ...createAccountActions({ set, get, persist }),

    hydrate: (data) => set({ ...data, hydrated: true }),
    reload: async () => {
      // Let in-flight writes settle first so the reload reflects them.
      await queue.flush()
      const data = await backend.load()
      if (data) get().hydrate(data)
    },

    setMonth: (month) => set({ month }),
    shiftMonth: (delta) => set((s) => ({ month: addMonths(s.month, delta) })),

    addTransaction: (tx) => {
      const created = { ...tx, id: newId() }
      insert([created])
      return created
    },
    addTransactions: (txs) => {
      const existing = new Set(get().transactions.map((t) => t.id))
      const created = txs.map((t) => ({ ...t, id: t.id ?? newId() })).filter((t) => !existing.has(t.id))
      insert(created)
      return created.length
    },
    updateTransaction: (id, patch) => {
      if (!get().transactions.some((t) => t.id === id)) return
      set((s) => ({
        transactions: s.transactions
          .map((t) => {
            if (t.id !== id) return t
            const { note, accountId, ...next } = { ...t, ...patch }
            // "" clears the note or account
            return clean({ ...next, note: note || undefined, accountId: accountId || undefined })
          })
          .sort(byDateDesc),
      }))
      persist("update transaction", (b) => b.updateTransaction(id, patch))
    },
    deleteTransactions: (ids) => {
      const drop = new Set(ids)
      const removed = get().transactions.filter((t) => drop.has(t.id))
      if (removed.length === 0) return
      set((s) => ({ transactions: s.transactions.filter((t) => !drop.has(t.id)) }))
      persist("delete transactions", (b) => b.deleteTransactions(removed.map((t) => t.id)))
    },

    postRecurring: (month) => {
      const { recurring, transactions } = get()
      const now = today()
      // biome-ignore lint/complexity/useMathMinMax: comparing ISO date strings, not numbers
      const to = lastDay(month) < now ? lastDay(month) : now
      const created = materialize(recurring, transactions, firstDay(month), to, newId)
      insert(created)
      return created.length
    },

    updateSettings: (patch) => {
      const settings = { ...get().settings, ...patch }
      set({ settings })
      persist("save settings", (b) => b.updateSettings(settings))
    },
    setRule: (rule) => get().updateSettings({ rule }),

    addGoal: (goal) => {
      const created = clean({ ...goal, id: newId() })
      set((s) => ({ goals: [...s.goals, created] }))
      persist("add goal", (b) => b.saveGoal(created))
      return created
    },
    updateGoal: (id, patch) => {
      const current = get().goals.find((g) => g.id === id)
      if (!current) return
      const next = clean({ ...current, ...patch })
      set((s) => ({ goals: s.goals.map((g) => (g.id === id ? next : g)) }))
      persist("update goal", (b) => b.saveGoal(next))
    },
    deleteGoal: (id) => {
      const removed = get().goals.find((g) => g.id === id)
      if (!removed) return undefined
      set((s) => ({ goals: s.goals.filter((g) => g.id !== id) }))
      persist("delete goal", (b) => b.deleteGoal(id))
      return removed
    },
    restoreGoal: (goal) => {
      if (get().goals.some((g) => g.id === goal.id)) return
      set((s) => ({ goals: [...s.goals, goal] }))
      persist("restore goal", (b) => b.saveGoal(goal))
    },
    contributeToGoal: (id, amount, date = today()) => {
      const goal = get().goals.find((g) => g.id === id)
      if (!goal || amount === 0) return
      if (goal.categoryId && amount > 0) {
        get().addTransaction({
          date,
          amount,
          type: "expense",
          categoryId: goal.categoryId,
          payee: goal.name,
          tags: ["goal"],
        })
        return
      }
      get().updateGoal(id, { saved: Math.max(0, goal.saved + amount) })
    },

    saveCategory: (category) => {
      const saved: Category = clean({ ...category, id: category.id ?? newId() })
      const exists = get().categories.some((c) => c.id === saved.id)
      set((s) => ({
        categories: exists ? s.categories.map((c) => (c.id === saved.id ? saved : c)) : [...s.categories, saved],
      }))
      persist(exists ? "update category" : "add category", (b) => b.saveCategory(saved))
      return saved
    },
    setBudget: (month, categoryId, amount) => {
      set((s) => {
        const { [categoryId]: _, ...rest } = s.budgets[month] ?? {}
        const byCat = amount === null ? rest : { ...rest, [categoryId]: amount }
        const { [month]: __, ...others } = s.budgets
        return { budgets: Object.keys(byCat).length ? { ...others, [month]: byCat } : others }
      })
      persist("save budget", (b) => b.setMonthlyBudget(month, categoryId, amount))
    },

    saveRecurring: (rule) => {
      const saved: RecurringRule = clean({ ...rule, id: rule.id ?? newId() })
      const exists = get().recurring.some((r) => r.id === saved.id)
      set((s) => ({
        recurring: exists ? s.recurring.map((r) => (r.id === saved.id ? saved : r)) : [...s.recurring, saved],
      }))
      persist(exists ? "update recurring rule" : "add recurring rule", (b) => b.saveRecurring(saved))
      return saved
    },
    deleteRecurring: (id) => {
      if (!get().recurring.some((r) => r.id === id)) return
      set((s) => ({ recurring: s.recurring.filter((r) => r.id !== id) }))
      persist("delete recurring rule", (b) => b.deleteRecurring(id))
    },

    saveSource: (source) => {
      const saved: IncomeSource = clean({ ...source, name: source.name.trim(), id: source.id ?? newId() })
      const exists = get().sources.some((s) => s.id === saved.id)
      set((s) => ({
        sources: exists ? s.sources.map((x) => (x.id === saved.id ? saved : x)) : [...s.sources, saved],
      }))
      persist(exists ? "update income source" : "add income source", (b) => b.saveSource(saved))
      return saved
    },
    deleteSource: (id) => {
      const removed = get().sources.find((s) => s.id === id)
      if (!removed) return undefined
      set((s) => ({ sources: s.sources.filter((x) => x.id !== id) }))
      persist("delete income source", (b) => b.deleteSource(id))
      return removed
    },

    importData: (data) => replaceAll(data),
    mergeData: (file) => {
      const { data, added, updated } = mergeExport(selectData(get()), file)
      set(data)
      // A merge can touch every table, so it's saved as one atomic replace of the merged data.
      persist("import data", (b) => b.replaceAll(data))
      return { added, updated }
    },
    loadDemo: () => replaceAll(generateDemoData()),
    clearAll: () => replaceAll(emptyData()),
  }
})

export const selectData = (s: BudgetState): BudgetData => ({
  categories: s.categories,
  transactions: s.transactions,
  accounts: s.accounts,
  transfers: s.transfers,
  recurring: s.recurring,
  sources: s.sources,
  budgets: s.budgets,
  goals: s.goals,
  settings: s.settings,
})

export { UNCATEGORIZED }
