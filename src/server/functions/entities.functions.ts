/** Server functions for goals, categories, accounts, transfers, income sources, recurring rules and monthly budgets. */
import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import {
  accountSchema,
  categorySchema,
  centsSchema,
  goalSchema,
  idSchema,
  incomeSourceSchema,
  monthKeySchema,
  recurringRuleSchema,
  transferSchema,
} from "@/domain/schemas"
import { getDb } from "../db/client.server"
import {
  deleteGoal,
  deleteRecurring,
  deleteSource,
  deleteTransfer,
  saveAccount,
  saveCategory,
  saveGoal,
  saveRecurring,
  saveSource,
  saveTransfer,
  setMonthlyBudget,
} from "../repositories/entities.server"

const ok = { ok: true as const }

export const saveGoalFn = createServerFn({ method: "POST" })
  .validator(goalSchema)
  .handler(async ({ data }) => {
    await saveGoal(await getDb(), data)
    return ok
  })

export const deleteGoalFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: idSchema }))
  .handler(async ({ data }) => {
    await deleteGoal(await getDb(), data.id)
    return ok
  })

export const saveCategoryFn = createServerFn({ method: "POST" })
  .validator(categorySchema)
  .handler(async ({ data }) => {
    await saveCategory(await getDb(), data)
    return ok
  })

export const setMonthlyBudgetFn = createServerFn({ method: "POST" })
  .validator(z.object({ month: monthKeySchema, categoryId: idSchema, amount: centsSchema.nullable() }))
  .handler(async ({ data }) => {
    await setMonthlyBudget(await getDb(), data.month, data.categoryId, data.amount)
    return ok
  })

export const saveRecurringFn = createServerFn({ method: "POST" })
  .validator(recurringRuleSchema)
  .handler(async ({ data }) => {
    await saveRecurring(await getDb(), data)
    return ok
  })

export const deleteRecurringFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: idSchema }))
  .handler(async ({ data }) => {
    await deleteRecurring(await getDb(), data.id)
    return ok
  })

export const saveSourceFn = createServerFn({ method: "POST" })
  .validator(incomeSourceSchema)
  .handler(async ({ data }) => {
    await saveSource(await getDb(), data)
    return ok
  })

export const deleteSourceFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: idSchema }))
  .handler(async ({ data }) => {
    await deleteSource(await getDb(), data.id)
    return ok
  })

export const saveAccountFn = createServerFn({ method: "POST" })
  .validator(accountSchema)
  .handler(async ({ data }) => {
    await saveAccount(await getDb(), data)
    return ok
  })

export const saveTransferFn = createServerFn({ method: "POST" })
  .validator(transferSchema)
  .handler(async ({ data }) => {
    await saveTransfer(await getDb(), data)
    return ok
  })

export const deleteTransferFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: idSchema }))
  .handler(async ({ data }) => {
    await deleteTransfer(await getDb(), data.id)
    return ok
  })
