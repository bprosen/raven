import type { IconKey } from "./icons"

/**
 * Core domain model. Everything here is plain serializable data so it can
 * move to a database / server functions later without changes.
 *
 * Money is always stored as integer minor units (cents) to avoid float drift.
 * Dates are ISO calendar strings ("YYYY-MM-DD") with no timezone attached.
 */

export type Cents = number
export type ISODate = string // YYYY-MM-DD
export type MonthKey = string // YYYY-MM

export type TxType = "income" | "expense"

/** The three buckets of the 50/30/20 rule. Savings includes debt payoff. */
export type BudgetGroup = "needs" | "wants" | "savings"

export const BUDGET_GROUPS: readonly BudgetGroup[] = ["needs", "wants", "savings"]

export interface Category {
  id: string
  name: string
  type: TxType
  /** Only meaningful for expense categories. */
  group: BudgetGroup | null
  /**
   * Default monthly amount. For expenses this is the budget; for income it is
   * the expected amount used by zero-based budgeting.
   */
  defaultBudget: Cents
  icon: IconKey
  /**
   * Expense only: from this month on, unspent budget carries into the next
   * month and overspending comes out of it. Unset means no carry-over.
   */
  rolloverFrom?: MonthKey
  archived?: boolean
}

export interface Transaction {
  id: string
  date: ISODate
  amount: Cents // always positive; direction comes from `type`
  type: TxType
  categoryId: string
  payee: string
  note?: string
  tags: string[]
  /** Set when the transaction was generated from a recurring rule. */
  recurringId?: string
  /** The account the money moved through, if tracked. */
  accountId?: string
  /** Shared by the parts of one split purchase (each part is its own transaction). */
  splitId?: string
}

export type Frequency = "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly"

export interface RecurringRule {
  id: string
  name: string
  amount: Cents
  type: TxType
  categoryId: string
  frequency: Frequency
  startDate: ISODate
  endDate?: ISODate
  active: boolean
  /** Posted transactions go to this account. */
  accountId?: string
}

/**
 * A saved place income comes from (an employer, client or side gig), so income
 * is recorded under one consistent name. Picking it fills the transaction's
 * payee, category and, when set, the usual amount.
 */
export interface IncomeSource {
  id: string
  name: string
  /** An income category. */
  categoryId: string
  /** The usual amount, if it's predictable. */
  amount?: Cents
  /** The account it's usually paid into. */
  accountId?: string
}

export interface RuleSplit {
  needs: number
  wants: number
  savings: number
}

export interface Settings {
  currency: string
  locale: string
  rule: RuleSplit
}

/** Month-specific budget overrides, falling back to Category.defaultBudget. */
export type MonthlyBudgets = Record<MonthKey, Record<string, Cents>>

/** Accent colors a goal can wear (CSS tokens `--goal-<color>` in index.css). */
export const GOAL_COLORS = ["violet", "sky", "emerald", "amber", "rose", "teal"] as const
export type GoalColor = (typeof GOAL_COLORS)[number]

/**
 * A savings target (sinking fund, emergency fund, debt payoff…).
 *
 * Progress = `saved` (money set aside outside tracked transactions: an opening
 * balance plus manual contributions) + every expense transaction in the linked
 * savings category dated on or after `startDate`.
 */
export interface Goal {
  id: string
  name: string
  icon: IconKey
  color: GoalColor
  target: Cents
  saved: Cents
  startDate: ISODate
  targetDate?: ISODate
  /** Savings category whose transfers count toward this goal. */
  categoryId?: string
  /** Counts toward emergency-fund coverage. */
  emergency?: boolean
  archived?: boolean
}

export const ACCOUNT_KINDS = ["checking", "savings", "cash", "investment", "credit", "loan"] as const
export type AccountKind = (typeof ACCOUNT_KINDS)[number]

/**
 * Somewhere money is held or owed. Balance = opening balance + income −
 * expenses recorded against it + transfers in − transfers out. Balances are
 * signed: debts (credit cards, loans) are negative.
 */
export interface Account {
  id: string
  name: string
  kind: AccountKind
  /** Signed balance on `openedOn`; negative for money owed. */
  openingBalance: Cents
  openedOn: ISODate
  archived?: boolean
}

/** Money moved between two of your accounts. Not income or spending, so budgets ignore it. */
export interface Transfer {
  id: string
  date: ISODate
  amount: Cents // always positive
  fromAccountId: string
  toAccountId: string
  note?: string
}

export interface BudgetData {
  categories: Category[]
  accounts: Account[]
  transfers: Transfer[]
  transactions: Transaction[]
  recurring: RecurringRule[]
  sources: IncomeSource[]
  budgets: MonthlyBudgets
  goals: Goal[]
  settings: Settings
}
