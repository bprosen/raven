import { ChartLine, CreditCard, HandCoins, Landmark, type LucideIcon, PiggyBank, Wallet } from "lucide-react"
import type { AccountKind } from "@/domain/types"
import { cn } from "@/lib/utils"

const ICON: Record<AccountKind, LucideIcon> = {
  checking: Landmark,
  savings: PiggyBank,
  cash: Wallet,
  investment: ChartLine,
  credit: CreditCard,
  loan: HandCoins,
}

/** Line icon for an account kind. Decorative: the name beside it carries the meaning. */
export function AccountIcon({ kind, className }: { kind: AccountKind; className?: string }) {
  const Icon = ICON[kind]
  return <Icon aria-hidden strokeWidth={1.75} className={cn("size-4 shrink-0", className)} />
}
