/**
 * Row ↔ domain conversion. The database uses NULL for "absent"; the domain
 * uses optional (undefined) fields. Keep all such translation here.
 */
import { DEFAULT_CATEGORY_ICON, DEFAULT_GOAL_ICON, toIconKey } from "@/domain/icons"
import type { Account, Category, Goal, IncomeSource, RecurringRule, Transaction, Transfer } from "@/domain/types"
import type { accounts, categories, goals, incomeSources, recurringRules, transactions, transfers } from "./schema"

type CategoryRow = typeof categories.$inferSelect
type TransactionRow = typeof transactions.$inferSelect
type RecurringRow = typeof recurringRules.$inferSelect
type GoalRow = typeof goals.$inferSelect
type SourceRow = typeof incomeSources.$inferSelect
type AccountRow = typeof accounts.$inferSelect
type TransferRow = typeof transfers.$inferSelect

const opt = <T>(v: T | null): T | undefined => (v === null ? undefined : v)

export const toCategory = (r: CategoryRow): Category => ({
  id: r.id,
  name: r.name,
  type: r.type,
  group: r.group,
  defaultBudget: r.defaultBudget,
  icon: toIconKey(r.icon, DEFAULT_CATEGORY_ICON),
  ...(r.rolloverFrom ? { rolloverFrom: r.rolloverFrom } : {}),
  ...(r.archived ? { archived: true } : {}),
})

export const fromCategory = (c: Category, position: number): typeof categories.$inferInsert => ({
  id: c.id,
  name: c.name,
  type: c.type,
  group: c.group,
  defaultBudget: c.defaultBudget,
  icon: c.icon,
  rolloverFrom: c.rolloverFrom ?? null,
  archived: c.archived ?? false,
  position,
})

export const toTransaction = (r: TransactionRow): Transaction => ({
  id: r.id,
  date: r.date,
  amount: r.amount,
  type: r.type,
  categoryId: r.categoryId,
  payee: r.payee,
  note: opt(r.note),
  tags: r.tags,
  recurringId: opt(r.recurringId),
  accountId: opt(r.accountId),
  splitId: opt(r.splitId),
})

export const fromTransaction = (t: Transaction): typeof transactions.$inferInsert => ({
  id: t.id,
  date: t.date,
  amount: t.amount,
  type: t.type,
  categoryId: t.categoryId,
  payee: t.payee,
  note: t.note || null,
  tags: t.tags,
  recurringId: t.recurringId ?? null,
  accountId: t.accountId ?? null,
  splitId: t.splitId ?? null,
})

export const toRecurring = (r: RecurringRow): RecurringRule => ({
  id: r.id,
  name: r.name,
  amount: r.amount,
  type: r.type,
  categoryId: r.categoryId,
  frequency: r.frequency,
  startDate: r.startDate,
  endDate: opt(r.endDate),
  active: r.active,
  accountId: opt(r.accountId),
})

export const fromRecurring = (r: RecurringRule): typeof recurringRules.$inferInsert => ({
  ...r,
  endDate: r.endDate ?? null,
  accountId: r.accountId ?? null,
})

export const toGoal = (r: GoalRow): Goal => ({
  id: r.id,
  name: r.name,
  icon: toIconKey(r.icon, DEFAULT_GOAL_ICON),
  color: r.color,
  target: r.target,
  saved: r.saved,
  startDate: r.startDate,
  ...(r.targetDate ? { targetDate: r.targetDate } : {}),
  ...(r.categoryId ? { categoryId: r.categoryId } : {}),
  ...(r.emergency ? { emergency: true } : {}),
  ...(r.archived ? { archived: true } : {}),
})

export const fromGoal = (g: Goal): typeof goals.$inferInsert => ({
  id: g.id,
  name: g.name,
  icon: g.icon,
  color: g.color,
  target: g.target,
  saved: g.saved,
  startDate: g.startDate,
  targetDate: g.targetDate ?? null,
  categoryId: g.categoryId ?? null,
  emergency: g.emergency ?? false,
  archived: g.archived ?? false,
})

export const toSource = (r: SourceRow): IncomeSource => ({
  id: r.id,
  name: r.name,
  categoryId: r.categoryId,
  ...(r.amount !== null ? { amount: r.amount } : {}),
  ...(r.accountId ? { accountId: r.accountId } : {}),
})

export const fromSource = (s: IncomeSource): typeof incomeSources.$inferInsert => ({
  id: s.id,
  name: s.name,
  categoryId: s.categoryId,
  amount: s.amount ?? null,
  accountId: s.accountId ?? null,
})

export const toAccount = (r: AccountRow): Account => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  openingBalance: r.openingBalance,
  openedOn: r.openedOn,
  ...(r.archived ? { archived: true } : {}),
})

export const fromAccount = (a: Account, position: number): typeof accounts.$inferInsert => ({
  id: a.id,
  name: a.name,
  kind: a.kind,
  openingBalance: a.openingBalance,
  openedOn: a.openedOn,
  archived: a.archived ?? false,
  position,
})

export const toTransfer = (r: TransferRow): Transfer => ({
  id: r.id,
  date: r.date,
  amount: r.amount,
  fromAccountId: r.fromAccountId,
  toAccountId: r.toAccountId,
  note: opt(r.note),
})

export const fromTransfer = (t: Transfer): typeof transfers.$inferInsert => ({
  id: t.id,
  date: t.date,
  amount: t.amount,
  fromAccountId: t.fromAccountId,
  toAccountId: t.toAccountId,
  note: t.note || null,
})
