import { useShallow } from "zustand/react/shallow"
import { selectData, useBudget } from "@/store/budget-store"

/** All persisted data (no actions), re-rendering only when a slice changes. */
export function useBudgetData() {
  return useBudget(useShallow(selectData))
}
