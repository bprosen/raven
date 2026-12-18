/**
 * Database schema (SQLite via libSQL, managed with Drizzle).
 *
 * Mirrors `src/domain/types.ts`:
 * - money columns are INTEGER cents
 * - dates are TEXT "YYYY-MM-DD" (months "YYYY-MM"), never timestamps
 * - array/object fields are JSON TEXT columns
 *
 * After changing this file run `pnpm db:generate` to create a migration in
 * ./drizzle (commit it). Migrations are applied automatically on server start.
 */
import { sql } from "drizzle-orm"
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core"
import type { AccountKind, BudgetGroup, Frequency, GoalColor, Settings, TxType } from "@/domain/types"

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
}

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").$type<TxType>().notNull(),
  group: text("group").$type<BudgetGroup>(),
  defaultBudget: integer("default_budget").notNull().default(0),
  icon: text("icon").notNull().default("tag"),
  /** First month whose leftover budget carries forward; NULL when carry-over is off. */
  rolloverFrom: text("rollover_from"),
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  /** Display order (the domain keeps categories as an ordered array). */
  position: integer("position").notNull().default(0),
  ...timestamps,
})

export const recurringRules = sqliteTable("recurring_rules", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  amount: integer("amount").notNull(),
  type: text("type").$type<TxType>().notNull(),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id),
  frequency: text("frequency").$type<Frequency>().notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  accountId: text("account_id").references(() => accounts.id),
  ...timestamps,
})

/** Where money is held or owed (see Account). Archived, never deleted. */
export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").$type<AccountKind>().notNull(),
  openingBalance: integer("opening_balance").notNull().default(0),
  openedOn: text("opened_on").notNull(),
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  /** Display order (the domain keeps accounts as an ordered array). */
  position: integer("position").notNull().default(0),
  ...timestamps,
})

/** Money moved between two accounts; not part of any budget. */
export const transfers = sqliteTable(
  "transfers",
  {
    id: text("id").primaryKey(),
    date: text("date").notNull(),
    amount: integer("amount").notNull(),
    fromAccountId: text("from_account_id")
      .notNull()
      .references(() => accounts.id),
    toAccountId: text("to_account_id")
      .notNull()
      .references(() => accounts.id),
    note: text("note"),
    ...timestamps,
  },
  (t) => [index("transfers_date_idx").on(t.date)],
)

/** Saved income sources (see IncomeSource). Transactions copy the name; they don't link here. */
export const incomeSources = sqliteTable("income_sources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id),
  amount: integer("amount"),
  accountId: text("account_id").references(() => accounts.id),
  ...timestamps,
})

export const transactions = sqliteTable(
  "transactions",
  {
    id: text("id").primaryKey(),
    date: text("date").notNull(),
    amount: integer("amount").notNull(),
    type: text("type").$type<TxType>().notNull(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id),
    payee: text("payee").notNull().default(""),
    note: text("note"),
    tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default([]),
    /** Not a foreign key: posted history is kept when a rule is deleted. */
    recurringId: text("recurring_id"),
    accountId: text("account_id").references(() => accounts.id),
    /** Groups the parts of a split purchase. */
    splitId: text("split_id"),
    ...timestamps,
  },
  (t) => [index("transactions_date_idx").on(t.date), index("transactions_category_idx").on(t.categoryId)],
)

/** Month-specific budget overrides; absent rows fall back to categories.default_budget. */
export const monthlyBudgets = sqliteTable(
  "monthly_budgets",
  {
    month: text("month").notNull(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
  },
  (t) => [primaryKey({ columns: [t.month, t.categoryId] })],
)

/** Savings goals. Linked-category contributions are derived from transactions, not stored. */
export const goals = sqliteTable("goals", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("target"),
  color: text("color").$type<GoalColor>().notNull(),
  target: integer("target").notNull(),
  saved: integer("saved").notNull().default(0),
  startDate: text("start_date").notNull(),
  targetDate: text("target_date"),
  /** Set to NULL if the category goes away; the goal keeps its own balance. */
  categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
  emergency: integer("emergency", { mode: "boolean" }).notNull().default(false),
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
  ...timestamps,
})

/** Single-row table (id = 1) holding the Settings object as JSON. */
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  data: text("data", { mode: "json" }).$type<Settings>().notNull(),
})

export const schema = { categories, recurringRules, transactions, monthlyBudgets, goals, settings }
