/**
 * Runtime validation for data crossing the network boundary (server function
 * inputs). Client-safe: no server imports.
 *
 * Each schema is checked against its TypeScript type with `satisfies`, so the
 * two can't drift apart silently.
 */
import { z } from "zod"
import { ICONS } from "./icons"
import {
  ACCOUNT_KINDS,
  type Account,
  type BudgetData,
  type Category,
  GOAL_COLORS,
  type Goal,
  type IncomeSource,
  type MonthlyBudgets,
  type RecurringRule,
  type RuleSplit,
  type Settings,
  type Transaction,
  type Transfer,
} from "./types"

export const idSchema = z.string().min(1).max(64)
export const centsSchema = z.number().int().min(0).max(1_000_000_000_00)
/** Balances can be negative (money owed). */
export const signedCentsSchema = z.number().int().min(-1_000_000_000_00).max(1_000_000_000_00)
export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
export const monthKeySchema = z.string().regex(/^\d{4}-\d{2}$/, "Expected YYYY-MM")
export const txTypeSchema = z.enum(["income", "expense"])
export const budgetGroupSchema = z.enum(["needs", "wants", "savings"])
export const frequencySchema = z.enum(["weekly", "biweekly", "monthly", "quarterly", "yearly"])

export const categorySchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(80),
  type: txTypeSchema,
  group: budgetGroupSchema.nullable(),
  defaultBudget: centsSchema,
  icon: z.enum(ICONS),
  rolloverFrom: monthKeySchema.optional(),
  archived: z.boolean().optional(),
}) satisfies z.ZodType<Category>

export const accountSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1).max(80),
  kind: z.enum(ACCOUNT_KINDS),
  openingBalance: signedCentsSchema,
  openedOn: isoDateSchema,
  archived: z.boolean().optional(),
}) satisfies z.ZodType<Account>

export const transferSchema = z
  .object({
    id: idSchema,
    date: isoDateSchema,
    amount: centsSchema.min(1),
    fromAccountId: idSchema,
    toAccountId: idSchema,
    note: z.string().max(1000).optional(),
  })
  .refine(
    (t) => t.fromAccountId !== t.toAccountId,
    "A transfer needs two different accounts",
  ) satisfies z.ZodType<Transfer>

export const transactionSchema = z.object({
  id: idSchema,
  date: isoDateSchema,
  amount: centsSchema,
  type: txTypeSchema,
  categoryId: idSchema,
  payee: z.string().max(200),
  note: z.string().max(1000).optional(),
  tags: z.array(z.string().max(40)).max(20),
  recurringId: idSchema.optional(),
  accountId: idSchema.optional(),
  splitId: idSchema.optional(),
}) satisfies z.ZodType<Transaction>

/** Fields a client may change on an existing transaction. An empty `accountId` clears it. */
export const transactionPatchSchema = transactionSchema
  .omit({ id: true })
  .extend({ accountId: idSchema.or(z.literal("")) })
  .partial()

export const recurringRuleSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(120),
  amount: centsSchema,
  type: txTypeSchema,
  categoryId: idSchema,
  frequency: frequencySchema,
  startDate: isoDateSchema,
  endDate: isoDateSchema.optional(),
  active: z.boolean(),
  accountId: idSchema.optional(),
}) satisfies z.ZodType<RecurringRule>

/** Whole-percent shares of income per bucket; they must add up to 100. */
export const ruleSplitSchema = z
  .object({
    needs: z.number().int().min(0).max(100),
    wants: z.number().int().min(0).max(100),
    savings: z.number().int().min(0).max(100),
  })
  .refine(
    (r) => r.needs + r.wants + r.savings === 100,
    "Needs, wants and savings must add up to 100%",
  ) satisfies z.ZodType<RuleSplit>

export const settingsSchema = z.object({
  currency: z.string().length(3),
  locale: z.string().min(2).max(20),
  rule: ruleSplitSchema,
}) satisfies z.ZodType<Settings>

export const monthlyBudgetsSchema = z.record(
  monthKeySchema,
  z.record(idSchema, centsSchema),
) satisfies z.ZodType<MonthlyBudgets>

export const goalSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(80),
  icon: z.enum(ICONS),
  color: z.enum(GOAL_COLORS),
  target: centsSchema.min(1),
  saved: centsSchema,
  startDate: isoDateSchema,
  targetDate: isoDateSchema.optional(),
  categoryId: idSchema.optional(),
  emergency: z.boolean().optional(),
  archived: z.boolean().optional(),
}) satisfies z.ZodType<Goal>

export const incomeSourceSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1).max(80),
  categoryId: idSchema,
  amount: centsSchema.min(1).optional(),
  accountId: idSchema.optional(),
}) satisfies z.ZodType<IncomeSource>

export const budgetDataSchema = z.object({
  categories: z.array(categorySchema),
  // Backups made before accounts existed have none.
  accounts: z.array(accountSchema).default([]),
  transfers: z.array(transferSchema).default([]),
  transactions: z.array(transactionSchema),
  recurring: z.array(recurringRuleSchema),
  // Backups made before income sources existed have none.
  sources: z.array(incomeSourceSchema).default([]),
  budgets: monthlyBudgetsSchema,
  goals: z.array(goalSchema),
  settings: settingsSchema,
}) satisfies z.ZodType<BudgetData>
