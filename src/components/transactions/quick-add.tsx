import { CircleAlert, CopyPlus, CornerDownLeft, Eraser, SlidersHorizontal, X } from "lucide-react"
import { type ReactNode, useEffect, useRef } from "react"
import { PayeeField } from "@/components/dialogs/payee-field"
import { AccountSelect } from "@/components/kit/account-select"
import { CategorySelect } from "@/components/kit/category-select"
import { ItemIcon } from "@/components/kit/item-icon"
import { MoneyInput } from "@/components/kit/money-input"
import { Panel } from "@/components/kit/panel"
import { Segmented } from "@/components/kit/segmented"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDate, formatFullDate, today } from "@/domain/dates"
import { useLocale, useMoney } from "@/hooks/use-money"
import { cn } from "@/lib/utils"
import { useBudget } from "@/store/budget-store"
import { useUI } from "@/store/ui-store"
import { useQuickAdd } from "./use-quick-add"

const REASON = { tag: undefined, source: "from the income source", history: "from past transactions" } as const

const LABEL = "truncate text-xs text-muted-foreground"

/** How many of this session's additions to list under the form. */
const RECENT = 5

/**
 * Type a line, or fill the fields, then Enter. The fields stay filled after
 * adding, so several charges at the same place only need a new amount or day.
 */
export function QuickAdd() {
  const q = useQuickAdd()
  const { fields } = q
  const line = useRef<HTMLInputElement>(null)
  const focusRequested = useUI((s) => s.quickAddRequested)

  useEffect(() => {
    if (!focusRequested) return
    line.current?.focus()
    useUI.getState().quickAddFocused()
  }, [focusRequested])

  const reason = fields.categoryReason ? REASON[fields.categoryReason] : undefined

  return (
    <Panel
      title="Quick add"
      description="Type a line like “12.50 corner market #groceries yesterday”, or fill the fields. Enter adds it and keeps the fields, so the next charge only needs a new amount or date."
      action={
        q.dirty && (
          <Button variant="ghost" size="sm" onClick={q.clear}>
            <Eraser /> Clear
          </Button>
        )
      }
    >
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          q.save()
        }}
      >
        <div className="flex gap-2">
          <Input
            ref={line}
            aria-label="Quick add"
            placeholder="Amount, payee, #category, @account, date (MM/DD/YYYY)"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            className="h-10 text-base sm:text-sm"
            value={q.text}
            onChange={(e) => q.setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Tab" && !e.shiftKey) {
                const next = q.complete()
                if (next) {
                  e.preventDefault()
                  q.setText(next)
                }
              } else if (e.key === "Escape" && q.text) {
                e.preventDefault()
                q.setText("")
              }
            }}
          />
          <Button type="submit" variant="default" className="h-10" disabled={!q.ready}>
            {q.repeatAsked ? <CopyPlus /> : <CornerDownLeft />} {q.repeatAsked ? "Add again" : "Add"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={q.details}
            aria-label="Add with more details"
          >
            <SlidersHorizontal />
            <span className="max-sm:hidden">Details</span>
          </Button>
        </div>

        {q.repeatAsked && (
          <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CircleAlert aria-hidden className="size-3.5 text-warn" />
            Same as the one you just added. Press Enter again to add it a second time, or change the amount or date.
          </p>
        )}

        {q.problems.length > 0 && (
          <ul className="grid gap-1">
            {q.problems.map((p) => (
              <li key={p} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CircleAlert aria-hidden className="size-3.5 text-warn" />
                {p}
              </li>
            ))}
          </ul>
        )}

        <fieldset className="grid grid-cols-2 items-end gap-3 sm:grid-cols-6 xl:flex">
          <legend className="sr-only">Transaction</legend>
          <Field label="Type" className="col-span-2">
            <Segmented
              ariaLabel="Type"
              value={fields.type}
              onChange={q.setType}
              options={[
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income" },
              ]}
            />
          </Field>
          <Field label="Amount" htmlFor="qa-amount" className="sm:col-span-2 xl:w-24">
            <MoneyInput
              id="qa-amount"
              value={fields.amount}
              onValueChange={(amount) => q.edit({ amount })}
              className="text-left"
            />
          </Field>
          <Field label="Date" htmlFor="qa-date" className="sm:col-span-2 xl:w-36">
            <Input id="qa-date" type="date" value={fields.date} onChange={(e) => q.edit({ date: e.target.value })} />
          </Field>
          <PayeeField
            id="qa-payee"
            type={fields.type}
            value={fields.payee}
            onChange={q.setPayee}
            labelClassName={LABEL}
            className={cn("col-span-2 min-w-0 xl:min-w-36 xl:flex-1", !q.hasAccounts && "sm:col-span-3")}
          />
          <Field
            label={reason ? `Category · ${reason}` : "Category"}
            htmlFor="qa-category"
            className={cn("sm:col-span-2 xl:w-48", !q.hasAccounts && "col-span-2 sm:col-span-3")}
          >
            <CategorySelect
              id="qa-category"
              type={fields.type}
              value={fields.categoryId || null}
              onChange={q.setCategory}
            />
          </Field>
          {q.hasAccounts && (
            <Field label="Account" htmlFor="qa-account" className="sm:col-span-2 xl:w-40">
              <AccountSelect id="qa-account" value={fields.accountId} onChange={(accountId) => q.edit({ accountId })} />
            </Field>
          )}
        </fieldset>
      </form>

      {q.added.length > 0 && (
        <section aria-label="Added just now" className="mt-4 border-t border-hairline pt-3">
          <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">Added just now</h3>
          <ul className="grid gap-1" aria-live="polite">
            {q.added.slice(0, RECENT).map((id) => (
              <AddedRow key={id} id={id} onUndo={() => q.forget(id)} />
            ))}
          </ul>
        </section>
      )}
    </Panel>
  )
}

function Field({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string
  htmlFor?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn("grid min-w-0 gap-1.5", className)}>
      {htmlFor ? (
        <Label htmlFor={htmlFor} className={LABEL}>
          {label}
        </Label>
      ) : (
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
      )}
      {children}
    </div>
  )
}

function AddedRow({ id, onUndo }: { id: string; onUndo: () => void }) {
  const t = useBudget((s) => s.transactions.find((x) => x.id === id))
  const category = useBudget((s) => s.categories.find((c) => c.id === t?.categoryId))
  const money = useMoney()
  const locale = useLocale()
  if (!t) return null
  return (
    <li className="flex items-center gap-2 text-sm">
      {category && <ItemIcon icon={category.icon} className="text-muted-foreground" />}
      <span className="min-w-0 flex-1 truncate">
        {t.payee || category?.name}
        <span className="text-muted-foreground">
          {" "}
          · {category?.name} ·{" "}
          {t.date.slice(0, 4) === today().slice(0, 4) ? formatDate(t.date, locale) : formatFullDate(t.date, locale)}
        </span>
      </span>
      <span className="num">{money(t.type === "income" ? t.amount : -t.amount, { signed: t.type === "income" })}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Undo ${t.payee || "transaction"}`}
        onClick={() => {
          useBudget.getState().deleteTransactions([t.id])
          onUndo()
        }}
      >
        <X />
      </Button>
    </li>
  )
}
