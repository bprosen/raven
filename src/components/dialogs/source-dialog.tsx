import { useEffect, useState } from "react"
import { toast } from "sonner"
import { AccountSelect } from "@/components/kit/account-select"
import { CategorySelect } from "@/components/kit/category-select"
import { MoneyInput } from "@/components/kit/money-input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import { recordedUnder, sourceNameTaken } from "@/domain/sources"
import type { Cents, IncomeSource } from "@/domain/types"
import { UNCATEGORIZED, useBudget } from "@/store/budget-store"

/** `{}` opens a new source; `{ source }` edits one; `null` is closed. */
export type SourceDraft = { source?: IncomeSource }

interface Form {
  name: string
  categoryId: string
  amount: Cents
  accountId: string | undefined
}

const initial = (d: SourceDraft): Form => ({
  name: d.source?.name ?? "",
  categoryId: d.source?.categoryId ?? UNCATEGORIZED.income,
  amount: d.source?.amount ?? 0,
  accountId: d.source?.accountId,
})

export function SourceDialog({ draft, onClose }: { draft: SourceDraft | null; onClose: () => void }) {
  const sources = useBudget((s) => s.sources)
  const transactions = useBudget((s) => s.transactions)
  const save = useBudget((s) => s.saveSource)
  const updateTransaction = useBudget((s) => s.updateTransaction)
  const hasAccounts = useBudget((s) => s.accounts.some((a) => !a.archived))
  const [form, setForm] = useState<Form>(() => initial(draft ?? {}))
  const [renamePast, setRenamePast] = useState(true)
  useEffect(() => {
    if (draft) {
      setForm(initial(draft))
      setRenamePast(true)
    }
  }, [draft])
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  const editing = draft?.source
  const name = form.name.trim()
  const duplicate = sourceNameTaken(sources, name, editing?.id)
  const valid = name.length > 0 && !duplicate
  const renamed = editing && name && name !== editing.name
  const past = renamed ? recordedUnder(transactions, editing.name) : []

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    save({
      id: editing?.id,
      name,
      categoryId: form.categoryId,
      amount: form.amount || undefined,
      accountId: form.accountId,
    })
    if (renamePast) for (const t of past) updateTransaction(t.id, { payee: name })
    toast.success(editing ? `${name} updated` : `${name} added`)
    onClose()
  }

  return (
    <Dialog open={draft !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit income source" : "New income source"}</DialogTitle>
            <DialogDescription>
              Pick it when you add income to fill in the name, category and usual amount.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-1.5">
            <Label htmlFor="source-name">Name</Label>
            <Input
              id="source-name"
              autoFocus
              placeholder="Employer, client, side gig…"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
            />
            {duplicate && <p className="text-sm text-(--bad)">A source with that name already exists.</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="source-category">Category</Label>
              <CategorySelect
                id="source-category"
                type="income"
                value={form.categoryId}
                onChange={(v) => set("categoryId", v)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="source-amount">Usual amount</Label>
              <MoneyInput
                id="source-amount"
                placeholder="Optional"
                value={form.amount}
                onValueChange={(v) => set("amount", v)}
                className="text-left"
              />
            </div>
          </div>

          {hasAccounts && (
            <div className="grid gap-1.5">
              <Label htmlFor="source-account">Paid into</Label>
              <AccountSelect id="source-account" value={form.accountId} onChange={(v) => set("accountId", v)} />
            </div>
          )}

          {past.length > 0 && (
            <Label className="flex items-center gap-2 text-sm font-normal">
              <Checkbox checked={renamePast} onCheckedChange={(c) => setRenamePast(c === true)} />
              Also rename {past.length} past transaction{past.length === 1 ? "" : "s"}
            </Label>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!valid}>
              {editing ? "Save" : "Add source"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
