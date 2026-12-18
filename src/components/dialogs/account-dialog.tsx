import { useEffect, useState } from "react"
import { toast } from "sonner"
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ACCOUNT_KIND_LABEL, isLiability, signedOpening } from "@/domain/accounts"
import { today } from "@/domain/dates"
import { ACCOUNT_KINDS, type Account, type AccountKind, type Cents } from "@/domain/types"
import { useBudget } from "@/store/budget-store"
import { AccountIcon } from "../accounts/account-icon"

/** `{}` opens a new account; `{ account }` edits one; `null` is closed. */
export type AccountDraft = { account?: Account }

interface Form {
  name: string
  kind: AccountKind
  /** As typed: for debts this is the amount owed, entered as a positive number. */
  opening: Cents
  openedOn: string
}

const initial = (d: AccountDraft): Form => ({
  name: d.account?.name ?? "",
  kind: d.account?.kind ?? "checking",
  opening: Math.abs(d.account?.openingBalance ?? 0),
  openedOn: d.account?.openedOn ?? today(),
})

const isKind = (v: string): v is AccountKind => ACCOUNT_KINDS.some((k) => k === v)

export function AccountDialog({ draft, onClose }: { draft: AccountDraft | null; onClose: () => void }) {
  const accounts = useBudget((s) => s.accounts)
  const save = useBudget((s) => s.saveAccount)
  const [form, setForm] = useState<Form>(() => initial(draft ?? {}))
  useEffect(() => {
    if (draft) setForm(initial(draft))
  }, [draft])
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  const editing = draft?.account
  const name = form.name.trim()
  const duplicate = accounts.some((a) => a.id !== editing?.id && a.name.toLowerCase() === name.toLowerCase())
  const valid = name.length > 0 && !duplicate && /^\d{4}-\d{2}-\d{2}$/.test(form.openedOn)
  const debt = isLiability(form.kind)
  // An asset opened overdrawn keeps its sign when edited; typed amounts are positive.
  const keepNegative = !debt && (editing?.openingBalance ?? 0) < 0

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    const openingBalance = keepNegative ? -form.opening : signedOpening(form.kind, form.opening)
    save({ ...(editing ?? {}), name, kind: form.kind, openingBalance, openedOn: form.openedOn })
    toast.success(editing ? `${name} updated` : `${name} added`)
    onClose()
  }

  return (
    <Dialog open={draft !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit account" : "New account"}</DialogTitle>
            <DialogDescription>A bank account, card, loan or cash you want to track.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-1.5">
            <Label htmlFor="account-name">Name</Label>
            <Input
              id="account-name"
              autoFocus
              placeholder="Everyday checking, Visa card…"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
            />
            {duplicate && <p className="text-sm text-(--bad)">An account with that name already exists.</p>}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="account-kind">Kind</Label>
            <Select value={form.kind} onValueChange={(v) => isKind(v) && set("kind", v)}>
              <SelectTrigger id="account-kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ACCOUNT_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    <AccountIcon kind={k} className="text-muted-foreground" />
                    {ACCOUNT_KIND_LABEL[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="account-opening">{debt ? "Amount owed" : "Balance"}</Label>
              <MoneyInput
                id="account-opening"
                value={form.opening}
                onValueChange={(v) => set("opening", v)}
                className="text-left"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="account-date">As of</Label>
              <Input
                id="account-date"
                type="date"
                value={form.openedOn}
                onChange={(e) => set("openedOn", e.target.value)}
              />
            </div>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            Transactions and transfers on this account after that date move the balance from here.
          </p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!valid}>
              {editing ? "Save" : "Add account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
