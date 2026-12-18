import { Trash2 } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { AccountSelect } from "@/components/kit/account-select"
import { CategorySelect } from "@/components/kit/category-select"
import { MoneyInput } from "@/components/kit/money-input"
import { Segmented } from "@/components/kit/segmented"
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { today } from "@/domain/dates"
import { FREQUENCIES, FREQUENCY_LABEL } from "@/domain/recurring"
import type { Frequency, RecurringRule, TxType } from "@/domain/types"
import { UNCATEGORIZED, useBudget } from "@/store/budget-store"

interface Form {
  name: string
  type: TxType
  amount: number
  categoryId: string
  frequency: Frequency
  startDate: string
  endDate: string
  active: boolean
  accountId: string | undefined
}

const initial = (r?: RecurringRule): Form => ({
  name: r?.name ?? "",
  type: r?.type ?? "expense",
  amount: r?.amount ?? 0,
  categoryId: r?.categoryId ?? "",
  accountId: r?.accountId,
  frequency: r?.frequency ?? "monthly",
  startDate: r?.startDate ?? today(),
  endDate: r?.endDate ?? "",
  active: r?.active ?? true,
})

/** Create (`rule` undefined) or edit a recurring rule. */
export function RecurringDialog({
  open,
  onOpenChange,
  rule,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  rule?: RecurringRule
}) {
  const save = useBudget((s) => s.saveRecurring)
  const remove = useBudget((s) => s.deleteRecurring)
  const [form, setForm] = useState<Form>(() => initial(rule))
  const hasAccounts = useBudget((s) => s.accounts.some((a) => !a.archived))
  useEffect(() => {
    if (open) setForm(initial(rule))
  }, [open, rule])
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  const valid = form.name.trim().length > 0 && form.amount > 0 && (!form.endDate || form.endDate >= form.startDate)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    save({
      ...(rule ? { id: rule.id } : {}),
      name: form.name.trim(),
      type: form.type,
      amount: form.amount,
      categoryId: form.categoryId || UNCATEGORIZED[form.type],
      frequency: form.frequency,
      startDate: form.startDate,
      endDate: form.endDate || undefined,
      active: form.active,
      accountId: form.accountId,
    })
    toast.success(rule ? "Rule updated" : "Recurring rule added")
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{rule ? "Edit recurring rule" : "New recurring rule"}</DialogTitle>
            <DialogDescription>Bills, subscriptions, savings transfers or paychecks that repeat.</DialogDescription>
          </DialogHeader>

          <Segmented
            ariaLabel="Type"
            stretch
            value={form.type}
            onChange={(v) => setForm((f) => ({ ...f, type: v, categoryId: "" }))}
            options={[
              { value: "expense", label: "Expense" },
              { value: "income", label: "Income" },
            ]}
          />

          <div className="grid gap-1.5">
            <Label htmlFor="rec-name">Name</Label>
            <Input
              id="rec-name"
              autoFocus
              placeholder={form.type === "income" ? "Payroll" : "Rent, streaming…"}
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="rec-amount">Amount</Label>
              <MoneyInput id="rec-amount" value={form.amount} onValueChange={(v) => set("amount", v)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="rec-frequency">Repeats</Label>
              <Select
                value={form.frequency}
                onValueChange={(v) => {
                  const f = FREQUENCIES.find((x) => x === v)
                  if (f) set("frequency", f)
                }}
              >
                <SelectTrigger id="rec-frequency" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCIES.map((f) => (
                    <SelectItem key={f} value={f}>
                      {FREQUENCY_LABEL[f]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="rec-category">Category</Label>
            <CategorySelect
              id="rec-category"
              type={form.type}
              value={form.categoryId || null}
              onChange={(v) => set("categoryId", v)}
            />
          </div>

          {hasAccounts && (
            <div className="grid gap-1.5">
              <Label htmlFor="rec-account">Account</Label>
              <AccountSelect id="rec-account" value={form.accountId} onChange={(v) => set("accountId", v)} />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="rec-start">First date</Label>
              <Input
                id="rec-start"
                type="date"
                value={form.startDate}
                onChange={(e) => e.target.value && set("startDate", e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="rec-end">Ends (optional)</Label>
              <Input id="rec-end" type="date" value={form.endDate} onChange={(e) => set("endDate", e.target.value)} />
            </div>
          </div>
          {form.endDate && form.endDate < form.startDate && (
            <p className="-mt-2 text-sm text-(--bad)">The end date is before the first date.</p>
          )}

          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-hairline bg-muted/30 p-3.5 text-sm transition-colors hover:bg-muted/50">
            <span>
              <span className="font-medium">Active</span>
              <span className="block text-xs text-muted-foreground">Paused rules don't schedule or post anything</span>
            </span>
            <Switch checked={form.active} onCheckedChange={(v) => set("active", v)} />
          </label>

          <DialogFooter className="gap-2 sm:justify-between">
            {rule ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  remove(rule.id)
                  toast(`${rule.name} deleted`, {
                    description: "Transactions it already posted are kept.",
                    action: { label: "Undo", onClick: () => save(rule) },
                  })
                  onOpenChange(false)
                }}
              >
                <Trash2 /> Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!valid}>
                {rule ? "Save" : "Add rule"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
