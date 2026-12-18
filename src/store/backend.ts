/**
 * Persistence adapter for the client store.
 *
 * The Zustand store stays the UI's source of truth and updates optimistically
 * (ids are generated client-side). After each local change the store calls the
 * matching method here so the server can persist it.
 *
 * - `memoryBackend`: no-ops. Used by tests and as the default until the app
 *   installs `serverBackend` (see src/routes/__root.tsx).
 * - `serverBackend` (src/store/server-backend.ts): calls TanStack Start server functions.
 *
 * To persist a new kind of change: add a method here, implement it in both
 * backends, and call it from a store action via `persist(...)`.
 */
import type {
  Account,
  BudgetData,
  Category,
  Cents,
  Goal,
  IncomeSource,
  MonthKey,
  RecurringRule,
  Settings,
  Transaction,
  Transfer,
} from "@/domain/types"

export interface BudgetBackend {
  load(): Promise<BudgetData | null>
  replaceAll(data: BudgetData): Promise<void>

  createTransactions(txs: Transaction[]): Promise<void>
  updateTransaction(id: string, patch: Partial<Omit<Transaction, "id">>): Promise<void>
  deleteTransactions(ids: string[]): Promise<void>

  updateSettings(settings: Settings): Promise<void>

  /** Inserts or updates. */
  saveGoal(goal: Goal): Promise<void>
  deleteGoal(id: string): Promise<void>
  saveCategory(category: Category): Promise<void>
  /** `null` clears the month's override. */
  setMonthlyBudget(month: MonthKey, categoryId: string, amount: Cents | null): Promise<void>
  saveRecurring(rule: RecurringRule): Promise<void>
  deleteRecurring(id: string): Promise<void>
  /** Inserts or updates. */
  saveSource(source: IncomeSource): Promise<void>
  deleteSource(id: string): Promise<void>
  /** Inserts or updates. Accounts are archived, never deleted. */
  saveAccount(account: Account): Promise<void>
  /** Inserts or updates. */
  saveTransfer(transfer: Transfer): Promise<void>
  deleteTransfer(id: string): Promise<void>
}

const noop = async () => {}

export const memoryBackend: BudgetBackend = {
  load: async () => null,
  replaceAll: noop,
  createTransactions: noop,
  updateTransaction: noop,
  deleteTransactions: noop,
  updateSettings: noop,
  saveGoal: noop,
  deleteGoal: noop,
  saveCategory: noop,
  setMonthlyBudget: noop,
  saveRecurring: noop,
  deleteRecurring: noop,
  saveSource: noop,
  deleteSource: noop,
  saveAccount: noop,
  saveTransfer: noop,
  deleteTransfer: noop,
}
