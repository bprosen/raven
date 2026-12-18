import { useCallback } from "react"
import { type FormatOptions, formatMoney } from "@/domain/money"
import type { Cents } from "@/domain/types"
import { useBudget } from "@/store/budget-store"

type Opts = Omit<FormatOptions, "currency" | "locale">

/** Returns a formatter bound to the user's currency + locale settings. */
export function useMoney() {
  const currency = useBudget((s) => s.settings.currency)
  const locale = useBudget((s) => s.settings.locale)
  return useCallback(
    (amount: Cents, opts: Opts = {}) => formatMoney(amount, { currency, locale, ...opts }),
    [currency, locale],
  )
}

export function useLocale() {
  return useBudget((s) => s.settings.locale)
}
