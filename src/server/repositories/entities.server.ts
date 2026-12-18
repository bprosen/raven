/**
 * Upserts and deletes for goals, categories, accounts, transfers, income
 * sources, recurring rules and monthly budget overrides. Input is validated by the server functions. SERVER ONLY.
 */
import { and, eq, sql } from "drizzle-orm"
import type { Account, Category, Cents, Goal, IncomeSource, MonthKey, RecurringRule, Transfer } from "@/domain/types"
import type { DB } from "../db/client.server"
import { fromAccount, fromCategory, fromGoal, fromRecurring, fromSource, fromTransfer } from "../db/mappers"
import { accounts, categories, goals, incomeSources, monthlyBudgets, recurringRules, transfers } from "../db/schema"

/* --------------------------------- Goals --------------------------------- */

export async function saveGoal(db: DB, goal: Goal) {
  const { id, ...row } = fromGoal(goal)
  await db
    .insert(goals)
    .values({ id, ...row })
    .onConflictDoUpdate({ target: goals.id, set: row })
}

export async function deleteGoal(db: DB, id: string) {
  const rows = await db.delete(goals).where(eq(goals.id, id)).returning({ id: goals.id })
  return rows.length
}

/* ------------------------------- Categories ------------------------------ */

/** Inserts a new category at the end of the list, or updates one in place (keeping its position). */
export async function saveCategory(db: DB, category: Category) {
  const [last] = await db.select({ max: sql<number>`coalesce(max(${categories.position}), -1)` }).from(categories)
  const { id, position, ...row } = fromCategory(category, (last?.max ?? -1) + 1)
  await db
    .insert(categories)
    .values({ id, position, ...row })
    .onConflictDoUpdate({ target: categories.id, set: row })
}

/* ------------------------------ Monthly budgets ------------------------------ */

/** Sets a month-specific budget; `null` removes the override (back to the default). */
export async function setMonthlyBudget(db: DB, month: MonthKey, categoryId: string, amount: Cents | null) {
  const where = and(eq(monthlyBudgets.month, month), eq(monthlyBudgets.categoryId, categoryId))
  if (amount === null) {
    await db.delete(monthlyBudgets).where(where)
    return
  }
  await db
    .insert(monthlyBudgets)
    .values({ month, categoryId, amount })
    .onConflictDoUpdate({ target: [monthlyBudgets.month, monthlyBudgets.categoryId], set: { amount } })
}

/* ----------------------------- Recurring rules ---------------------------- */

export async function saveRecurring(db: DB, rule: RecurringRule) {
  const { id, ...row } = fromRecurring(rule)
  await db
    .insert(recurringRules)
    .values({ id, ...row })
    .onConflictDoUpdate({ target: recurringRules.id, set: row })
}

/** Posted transactions keep their `recurringId` (history is preserved). */
export async function deleteRecurring(db: DB, id: string) {
  const rows = await db.delete(recurringRules).where(eq(recurringRules.id, id)).returning({ id: recurringRules.id })
  return rows.length
}

/* ------------------------------ Income sources ----------------------------- */

export async function saveSource(db: DB, source: IncomeSource) {
  const { id, ...row } = fromSource(source)
  await db
    .insert(incomeSources)
    .values({ id, ...row })
    .onConflictDoUpdate({ target: incomeSources.id, set: row })
}

/** Transactions keep the name they were recorded with. */
export async function deleteSource(db: DB, id: string) {
  const rows = await db.delete(incomeSources).where(eq(incomeSources.id, id)).returning({ id: incomeSources.id })
  return rows.length
}

/* --------------------------------- Accounts -------------------------------- */

/** Inserts a new account at the end of the list, or updates one in place (keeping its position). */
export async function saveAccount(db: DB, account: Account) {
  const [last] = await db.select({ max: sql<number>`coalesce(max(${accounts.position}), -1)` }).from(accounts)
  const { id, position, ...row } = fromAccount(account, (last?.max ?? -1) + 1)
  await db
    .insert(accounts)
    .values({ id, position, ...row })
    .onConflictDoUpdate({ target: accounts.id, set: row })
}

/* -------------------------------- Transfers -------------------------------- */

export async function saveTransfer(db: DB, transfer: Transfer) {
  const { id, ...row } = fromTransfer(transfer)
  await db
    .insert(transfers)
    .values({ id, ...row })
    .onConflictDoUpdate({ target: transfers.id, set: row })
}

export async function deleteTransfer(db: DB, id: string) {
  const rows = await db.delete(transfers).where(eq(transfers.id, id)).returning({ id: transfers.id })
  return rows.length
}
