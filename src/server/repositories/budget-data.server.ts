/**
 * Whole-dataset operations: load everything for the client store, bootstrap
 * an empty database, and replace everything (demo data / reset / restore).
 * SERVER ONLY.
 */
import { asc, desc } from "drizzle-orm"
import { settingsSchema } from "@/domain/schemas"
import { DEFAULT_SETTINGS, defaultCategories } from "@/domain/seed"
import type { BudgetData, MonthlyBudgets } from "@/domain/types"
import type { DB } from "../db/client.server"
import {
  fromAccount,
  fromCategory,
  fromGoal,
  fromRecurring,
  fromSource,
  fromTransaction,
  fromTransfer,
  toAccount,
  toCategory,
  toGoal,
  toRecurring,
  toSource,
  toTransaction,
  toTransfer,
} from "../db/mappers"
import {
  accounts,
  categories,
  goals,
  incomeSources,
  monthlyBudgets,
  recurringRules,
  settings,
  transactions,
  transfers,
} from "../db/schema"

/** SQLite caps bound parameters per statement; insert big arrays in slices. */
const CHUNK = 200
const chunks = <T>(items: T[]) =>
  Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) => items.slice(i * CHUNK, (i + 1) * CHUNK))

export async function loadBudgetData(db: DB): Promise<BudgetData> {
  const [cats, accountRows, transferRows, txs, rules, sourceRows, budgetRows, goalRows, settingsRow] =
    await Promise.all([
      db.select().from(categories).orderBy(asc(categories.position)),
      db.select().from(accounts).orderBy(asc(accounts.position)),
      db.select().from(transfers).orderBy(desc(transfers.date)),
      // newest first, matching the client store's ordering
      db.select().from(transactions).orderBy(desc(transactions.date)),
      db.select().from(recurringRules),
      db.select().from(incomeSources).orderBy(asc(incomeSources.name)),
      db.select().from(monthlyBudgets),
      db.select().from(goals).orderBy(asc(goals.createdAt), asc(goals.id)),
      db.select().from(settings).limit(1),
    ])

  const budgets: MonthlyBudgets = {}
  for (const row of budgetRows) {
    budgets[row.month] ??= {}
    budgets[row.month][row.categoryId] = row.amount
  }

  return {
    categories: cats.map(toCategory),
    accounts: accountRows.map(toAccount),
    transfers: transferRows.map(toTransfer),
    transactions: txs.map(toTransaction),
    recurring: rules.map(toRecurring),
    sources: sourceRows.map(toSource),
    budgets,
    goals: goalRows.map(toGoal),
    settings: settingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...settingsRow[0]?.data }).data ?? DEFAULT_SETTINGS,
  }
}

/** First run: give an empty database the default categories and settings. */
export async function ensureDefaults(db: DB) {
  const existing = await db.select({ id: categories.id }).from(categories).limit(1)
  if (existing.length > 0) return false
  await db.transaction(async (tx) => {
    await tx.insert(categories).values(defaultCategories().map(fromCategory))
    await tx.insert(settings).values({ id: 1, data: DEFAULT_SETTINGS }).onConflictDoNothing()
  })
  return true
}

/** Atomically replaces the entire dataset. */
export async function replaceBudgetData(db: DB, data: BudgetData) {
  await db.transaction(async (tx) => {
    // children before parents (foreign keys)
    await tx.delete(transactions)
    await tx.delete(goals)
    await tx.delete(monthlyBudgets)
    await tx.delete(recurringRules)
    await tx.delete(incomeSources)
    await tx.delete(transfers)
    await tx.delete(accounts)
    await tx.delete(categories)
    await tx.delete(settings)

    if (data.categories.length) await tx.insert(categories).values(data.categories.map(fromCategory))
    if (data.accounts.length) await tx.insert(accounts).values(data.accounts.map(fromAccount))
    for (const part of chunks(data.transfers)) await tx.insert(transfers).values(part.map(fromTransfer))
    for (const part of chunks(data.transactions)) await tx.insert(transactions).values(part.map(fromTransaction))
    for (const part of chunks(data.recurring)) await tx.insert(recurringRules).values(part.map(fromRecurring))
    for (const part of chunks(data.sources)) await tx.insert(incomeSources).values(part.map(fromSource))
    const budgetRows = Object.entries(data.budgets).flatMap(([month, byCat]) =>
      Object.entries(byCat).map(([categoryId, amount]) => ({ month, categoryId, amount })),
    )
    for (const part of chunks(budgetRows)) await tx.insert(monthlyBudgets).values(part)
    // keep the given order: createdAt has 1s resolution, so ties fall back to id order on load
    for (const part of chunks(data.goals)) await tx.insert(goals).values(part.map(fromGoal))
    await tx.insert(settings).values({ id: 1, data: data.settings })
  })
}
