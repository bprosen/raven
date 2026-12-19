import { useId, useMemo } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { pastPayees } from "@/domain/payees"
import type { TxType } from "@/domain/types"
import { cn } from "@/lib/utils"
import { useBudget } from "@/store/budget-store"

/** Longest payee the server accepts (see `transactionSchema`). */
export const PAYEE_MAX = 200

interface Props {
  value: string
  onChange: (name: string) => void
  id?: string
  /** Which past payees to offer (default spending). */
  type?: TxType
  className?: string
  labelClassName?: string
}

/** The payee box, offering payees you've used before for this type. */
export function PayeeField({ value, onChange, id = "tx-payee", type = "expense", className, labelClassName }: Props) {
  const transactions = useBudget((s) => s.transactions)
  const payees = useMemo(() => pastPayees(transactions, type), [transactions, type])
  const listId = useId()
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id} className={labelClassName}>
        Payee
      </Label>
      <Input
        id={id}
        placeholder="Store, person…"
        autoComplete="off"
        maxLength={PAYEE_MAX}
        list={listId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={listId}>
        {payees.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
    </div>
  )
}
