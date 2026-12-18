import { useEffect, useState } from "react"
import { toast } from "sonner"
import { AccountSelect } from "@/components/kit/account-select"
import { MoneyInput } from "@/components/kit/money-input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { today } from "@/domain/dates"
import type { Cents, Transfer } from "@/domain/types"
import { useBudget } from "@/store/budget-store"

/** `{}` opens a new transfer; `{ transfer }` edits one; `null` is closed. */
export type TransferDraft = { transfer?: Transfer; fromAccountId?: string }

interface Form {
  from: string | undefined
  to: string | undefined
  amount: Cents
  date: string
  note: string
}

const initial = (d: TransferDraft): Form => ({
  from: d.transfer?.fromAccountId ?? d.fromAccountId,
  to: d.transfer?.toAccountId,
  amount: d.transfer?.amount ?? 0,
  date: d.transfer?.date ?? today(),
  note: d.transfer?.note ?? "",
})

export function TransferDialog({ draft, onClose }: { draft: TransferDraft | null; onClose: () => void }) {
  const save = useBudget((s) => s.saveTransfer)
  const [form, setForm] = useState<Form>(() => initial(draft ?? {}))
  useEffect(() => {
    if (draft) setForm(initial(draft))
  }, [draft])
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  const editing = draft?.transfer
  const { from, to } = form
  const valid = Boolean(from && to && from !== to) && form.amount > 0 && /^\d{4}-\d{2}-\d{2}$/.test(form.date)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid || !from || !to) return
    save({
      id: editing?.id,
      fromAccountId: from,
      toAccountId: to,
      amount: form.amount,
      date: form.date,
      note: form.note,
    })
    toast.success(editing ? "Transfer updated" : "Transfer added")
    onClose()
  }

  return (
    <Dialog open={draft !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit transfer" : "New transfer"}</DialogTitle>
            <DialogDescription>
              Money moved between your own accounts, like a card payment or savings. It isn&apos;t spending, so budgets
              ignore it.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="transfer-from">From</Label>
              <AccountSelect
                id="transfer-from"
                allowNone={false}
                value={from}
                exclude={to}
                onChange={(v) => set("from", v)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="transfer-to">To</Label>
              <AccountSelect
                id="transfer-to"
                allowNone={false}
                value={to}
                exclude={from}
                onChange={(v) => set("to", v)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="transfer-amount">Amount</Label>
              <MoneyInput
                id="transfer-amount"
                value={form.amount}
                onValueChange={(v) => set("amount", v)}
                className="text-left"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="transfer-date">Date</Label>
              <Input id="transfer-date" type="date" value={form.date} onChange={(e) => set("date", e.target.value)} />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="transfer-note">Note</Label>
            <Input
              id="transfer-note"
              placeholder="Card payment, monthly savings…"
              value={form.note}
              onChange={(e) => set("note", e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!valid}>
              {editing ? "Save" : "Add transfer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
