import { useId, useMemo } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { pastPayees } from "@/domain/payees"
import { useBudget } from "@/store/budget-store"

/** The payee box for spending, offering payees you've used before. */
export function PayeeField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const transactions = useBudget((s) => s.transactions)
  const payees = useMemo(() => pastPayees(transactions, "expense"), [transactions])
  const listId = useId()
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="tx-payee">Payee</Label>
      <Input
        id="tx-payee"
        placeholder="Store, person…"
        autoComplete="off"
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
