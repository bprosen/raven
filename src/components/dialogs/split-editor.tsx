import { Plus, X } from "lucide-react"
import { CategorySelect } from "@/components/kit/category-select"
import { MoneyInput } from "@/components/kit/money-input"
import { Button } from "@/components/ui/button"
import type { SplitPart } from "@/domain/splits"
import type { Cents, TxType } from "@/domain/types"
import { useMoney } from "@/hooks/use-money"
import { cn } from "@/lib/utils"
import type { SplitLine } from "./use-transaction-form"

/** One payment divided across categories; the parts must add up to the total. */
export function SplitEditor({
  type,
  lines,
  remainder,
  onUpdate,
  onAdd,
  onRemove,
}: {
  type: TxType
  lines: SplitLine[]
  remainder: Cents
  onUpdate: (key: string, patch: Partial<SplitPart>) => void
  onAdd: () => void
  onRemove: (key: string) => void
}) {
  const money = useMoney()
  const ready = remainder === 0 && lines.every((l) => l.amount > 0)
  return (
    <div className="grid gap-2">
      <ul className="grid gap-2">
        {lines.map((l, i) => (
          <li key={l.key} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-center gap-2">
            <CategorySelect
              type={type}
              value={l.categoryId || null}
              placeholder="Category"
              ariaLabel={`Part ${i + 1} category`}
              onChange={(categoryId) => onUpdate(l.key, { categoryId })}
            />
            <MoneyInput
              aria-label={`Part ${i + 1} amount`}
              value={l.amount}
              onValueChange={(amount) => onUpdate(l.key, { amount })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove part ${i + 1}`}
              disabled={lines.length <= 2}
              onClick={() => onRemove(l.key)}
            >
              <X />
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onAdd}>
          <Plus /> Add part
        </Button>
        <output
          aria-live="polite"
          className={cn("num text-xs", ready ? "text-muted-foreground" : "font-medium text-(--warn)")}
        >
          {ready
            ? "Parts add up to the total"
            : remainder === 0
              ? "Each part needs an amount"
              : remainder > 0
                ? `${money(remainder)} left to assign`
                : `${money(-remainder)} over the total`}
        </output>
      </div>
    </div>
  )
}
