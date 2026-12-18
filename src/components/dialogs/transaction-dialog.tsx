import { Split, Trash2 } from "lucide-react"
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
import { PayeeField } from "./payee-field"
import { SourceField } from "./source-field"
import { SplitEditor } from "./split-editor"
import { useTransactionForm } from "./use-transaction-form"

export function TransactionDialog() {
  const t = useTransactionForm()
  const { form } = t

  return (
    <Dialog open={t.open} onOpenChange={(o) => !o && t.close()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            t.submit()
          }}
          className="grid gap-4"
        >
          <DialogHeader>
            <DialogTitle>{t.isEdit ? "Edit transaction" : "New transaction"}</DialogTitle>
            <DialogDescription>Shortcut: N</DialogDescription>
          </DialogHeader>

          <Segmented
            ariaLabel="Type"
            stretch
            value={form.type}
            onChange={t.setType}
            options={[
              { value: "expense", label: "Expense" },
              { value: "income", label: "Income" },
            ]}
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="tx-amount">{form.split ? "Total" : "Amount"}</Label>
              <MoneyInput
                id="tx-amount"
                autoFocus
                value={form.amount}
                onValueChange={(v) => t.set("amount", v)}
                className="text-left"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tx-date">Date</Label>
              <Input id="tx-date" type="date" value={form.date} onChange={(e) => t.set("date", e.target.value)} />
            </div>
          </div>

          {form.type === "income" ? (
            <SourceField
              value={form.payee}
              onChange={t.setPayee}
              onPick={t.pickSource}
              saveAsSource={t.saveAsSource}
              onSaveAsSourceChange={t.setSaveAsSource}
            />
          ) : (
            <PayeeField value={form.payee} onChange={t.setPayee} />
          )}

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="tx-category">{form.split ? "Categories" : "Category"}</Label>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="-my-1 text-muted-foreground"
                onClick={form.split ? t.split.stop : t.split.start}
              >
                <Split /> {form.split ? "Don't split" : "Split"}
              </Button>
            </div>
            {form.split ? (
              <SplitEditor
                type={form.type}
                lines={form.split}
                remainder={t.split.remainder}
                onUpdate={t.split.update}
                onAdd={t.split.add}
                onRemove={t.split.remove}
              />
            ) : (
              <>
                <CategorySelect
                  id="tx-category"
                  type={form.type}
                  value={form.categoryId || null}
                  onChange={t.setCategory}
                />
                {t.suggested && (
                  <p className="text-xs text-muted-foreground">From your past transactions with this payee.</p>
                )}
              </>
            )}
          </div>

          {t.hasAccounts && (
            <div className="grid gap-1.5">
              <Label htmlFor="tx-account">Account</Label>
              <AccountSelect id="tx-account" value={form.accountId} onChange={(v) => t.set("accountId", v)} />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="tx-note">Note</Label>
              <Input id="tx-note" value={form.note} onChange={(e) => t.set("note", e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tx-tags">Tags</Label>
              <Input
                id="tx-tags"
                placeholder="trip, work"
                value={form.tags}
                onChange={(e) => t.set("tags", e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {t.isEdit ? (
              <Button type="button" variant="destructive" onClick={t.remove}>
                <Trash2 /> Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={t.close}>
                Cancel
              </Button>
              <Button type="submit" variant="default" disabled={!t.valid}>
                {t.isEdit ? "Save" : "Add"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
