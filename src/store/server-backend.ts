import { getBudgetData, replaceAllData } from "@/server/functions/budget-data.functions"
import {
  deleteGoalFn,
  deleteRecurringFn,
  deleteSourceFn,
  deleteTransferFn,
  saveAccountFn,
  saveCategoryFn,
  saveGoalFn,
  saveRecurringFn,
  saveSourceFn,
  saveTransferFn,
  setMonthlyBudgetFn,
} from "@/server/functions/entities.functions"
import { updateSettingsFn } from "@/server/functions/settings.functions"
import {
  createTransactionsFn,
  deleteTransactionsFn,
  updateTransactionFn,
} from "@/server/functions/transactions.functions"
import type { BudgetBackend } from "./backend"

export const serverBackend: BudgetBackend = {
  load: () => getBudgetData(),
  replaceAll: async (data) => {
    await replaceAllData({ data })
  },
  createTransactions: async (transactions) => {
    await createTransactionsFn({ data: { transactions } })
  },
  updateTransaction: async (id, patch) => {
    await updateTransactionFn({ data: { id, patch } })
  },
  deleteTransactions: async (ids) => {
    await deleteTransactionsFn({ data: { ids } })
  },
  updateSettings: async (settings) => {
    await updateSettingsFn({ data: settings })
  },
  saveGoal: async (goal) => {
    await saveGoalFn({ data: goal })
  },
  deleteGoal: async (id) => {
    await deleteGoalFn({ data: { id } })
  },
  saveCategory: async (category) => {
    await saveCategoryFn({ data: category })
  },
  setMonthlyBudget: async (month, categoryId, amount) => {
    await setMonthlyBudgetFn({ data: { month, categoryId, amount } })
  },
  saveRecurring: async (rule) => {
    await saveRecurringFn({ data: rule })
  },
  deleteRecurring: async (id) => {
    await deleteRecurringFn({ data: { id } })
  },
  saveSource: async (source) => {
    await saveSourceFn({ data: source })
  },
  deleteSource: async (id) => {
    await deleteSourceFn({ data: { id } })
  },
  saveAccount: async (account) => {
    await saveAccountFn({ data: account })
  },
  saveTransfer: async (transfer) => {
    await saveTransferFn({ data: transfer })
  },
  deleteTransfer: async (id) => {
    await deleteTransferFn({ data: { id } })
  },
}
