/**
 * Store actions for accounts, transfers and replacing groups of transactions
 * (splits). Kept apart from budget-store.ts for size; same sync model.
 */
import type { Account, Transaction, Transfer } from "@/domain/types"
import type { BudgetBackend } from "./backend"
import type { BudgetActions } from "./budget-actions"
import type { BudgetState } from "./budget-store"
import { byDateDesc, clean, newId } from "./helpers"

interface Context {
  set: (update: (s: BudgetState) => Partial<BudgetState>) => void
  get: () => BudgetState
  persist: (label: string, op: (b: BudgetBackend) => Promise<void>) => void
}

type AccountActions = Pick<BudgetActions, "saveAccount" | "saveTransfer" | "deleteTransfer" | "replaceTransactions">

export function createAccountActions({ set, get, persist }: Context): AccountActions {
  return {
    saveAccount: (account) => {
      const saved: Account = clean({ ...account, name: account.name.trim(), id: account.id ?? newId() })
      const exists = get().accounts.some((a) => a.id === saved.id)
      set((s) => ({
        accounts: exists ? s.accounts.map((a) => (a.id === saved.id ? saved : a)) : [...s.accounts, saved],
      }))
      persist(exists ? "update account" : "add account", (b) => b.saveAccount(saved))
      return saved
    },

    saveTransfer: (transfer) => {
      const saved: Transfer = clean({
        ...transfer,
        note: transfer.note?.trim() || undefined,
        id: transfer.id ?? newId(),
      })
      const exists = get().transfers.some((t) => t.id === saved.id)
      set((s) => ({
        transfers: (exists ? s.transfers.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...s.transfers]).sort(
          byDateDesc,
        ),
      }))
      persist(exists ? "update transfer" : "add transfer", (b) => b.saveTransfer(saved))
      return saved
    },
    deleteTransfer: (id) => {
      const removed = get().transfers.find((t) => t.id === id)
      if (!removed) return undefined
      set((s) => ({ transfers: s.transfers.filter((t) => t.id !== id) }))
      persist("delete transfer", (b) => b.deleteTransfer(id))
      return removed
    },

    replaceTransactions: (ids, next) => {
      const drop = new Set(ids)
      const removed = get().transactions.filter((t) => drop.has(t.id))
      const created: Transaction[] = next.map((t) => clean({ ...t, id: newId() }))
      set((s) => ({
        transactions: [...created, ...s.transactions.filter((t) => !drop.has(t.id))].sort(byDateDesc),
      }))
      if (removed.length > 0) persist("delete transactions", (b) => b.deleteTransactions(removed.map((t) => t.id)))
      if (created.length > 0) persist("add transactions", (b) => b.createTransactions(created))
      return created
    },
  }
}
