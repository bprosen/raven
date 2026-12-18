/** Every way the budget store can change; implemented in ./budget-store.ts. */
import type { MergeResult, PartialExport } from "@/domain/backup"
import type {
  Account,
  BudgetData,
  Category,
  Cents,
  Goal,
  IncomeSource,
  ISODate,
  MonthKey,
  RecurringRule,
  RuleSplit,
  Settings,
  Transaction,
  Transfer,
} from "@/domain/types"

export interface BudgetActions {
  /** Replaces stored data with what the backend returned (no write-back). */
  hydrate: (data: BudgetData) => void
  /** Re-fetches everything from the backend. */
  reload: () => Promise<void>

  setMonth: (month: MonthKey) => void
  shiftMonth: (delta: number) => void

  addTransaction: (tx: Omit<Transaction, "id">) => Transaction
  /** Adds transactions; pass full transactions (with ids) to restore deleted ones. */
  addTransactions: (txs: (Omit<Transaction, "id"> & { id?: string })[]) => number
  updateTransaction: (id: string, patch: Partial<Omit<Transaction, "id">>) => void
  deleteTransactions: (ids: string[]) => void

  /** Posts due occurrences in the month (up to today) as transactions. */
  postRecurring: (month: MonthKey) => number

  updateSettings: (patch: Partial<Settings>) => void
  /** Sets the needs/wants/savings spread (whole percents summing to 100). */
  setRule: (rule: RuleSplit) => void

  addGoal: (goal: Omit<Goal, "id">) => Goal
  updateGoal: (id: string, patch: Partial<Omit<Goal, "id">>) => void
  /** Returns the removed goal (for undo via `restoreGoal`). */
  deleteGoal: (id: string) => Goal | undefined
  restoreGoal: (goal: Goal) => void
  /**
   * Adds money to a goal. Goals linked to a category get a real transfer
   * transaction; others just raise their own balance. Negative amounts
   * withdraw from the goal's own balance (never below zero).
   */
  contributeToGoal: (id: string, amount: Cents, date?: ISODate) => void

  /** Creates (no id) or updates a category. Categories are archived, never deleted. */
  saveCategory: (category: Omit<Category, "id"> & { id?: string }) => Category
  /** Sets this month's budget for a category; `null` reverts to the default. */
  setBudget: (month: MonthKey, categoryId: string, amount: Cents | null) => void

  saveRecurring: (rule: Omit<RecurringRule, "id"> & { id?: string }) => RecurringRule
  deleteRecurring: (id: string) => void

  /** Creates (no id) or updates an income source. */
  saveSource: (source: Omit<IncomeSource, "id"> & { id?: string }) => IncomeSource
  /** Returns the removed source (for undo via `saveSource`). */
  deleteSource: (id: string) => IncomeSource | undefined

  /**
   * Removes the transactions with `ids` and adds `next` in their place, in one
   * step (how split purchases are created and edited). Returns the new ones.
   */
  replaceTransactions: (ids: string[], next: Omit<Transaction, "id">[]) => Transaction[]

  /** Creates (no id) or updates an account. Accounts are archived, never deleted. */
  saveAccount: (account: Omit<Account, "id"> & { id?: string }) => Account
  /** Creates (no id) or updates a transfer between two accounts. */
  saveTransfer: (transfer: Omit<Transfer, "id"> & { id?: string }) => Transfer
  /** Returns the removed transfer (for undo via `saveTransfer`). */
  deleteTransfer: (id: string) => Transfer | undefined

  /** Replaces everything with data from a backup file. */
  importData: (data: BudgetData) => void
  /** Merges a partial export into the data by id (see `mergeExport`); returns how many records were added and updated. */
  mergeData: (file: PartialExport) => Omit<MergeResult, "data">
  loadDemo: () => void
  clearAll: () => void
}
