import { useEffect, useState } from "react"
import { toast } from "sonner"
import { today } from "@/domain/dates"
import { suggestCategory } from "@/domain/payees"
import { findSource, usableCategory } from "@/domain/sources"
import { type SplitPart, splitGroup, splitIsComplete, splitRemainder } from "@/domain/splits"
import type { Cents, IncomeSource, Transaction, TxType } from "@/domain/types"
import { newId, UNCATEGORIZED, useBudget } from "@/store/budget-store"
import { type TransactionDraft, useUI } from "@/store/ui-store"

export interface SplitLine extends SplitPart {
  key: string
}

export interface FormState {
  type: TxType
  amount: Cents
  date: string
  payee: string
  categoryId: string
  accountId: string | undefined
  note: string
  tags: string
  /** Set while splitting across categories. */
  split: SplitLine[] | null
}

const line = (categoryId = "", amount = 0): SplitLine => ({ key: newId(), categoryId, amount })

function initial(draft: TransactionDraft, group: Transaction[], lastAccountId: string | undefined): FormState {
  const isSplit = group.length > 1
  return {
    type: draft.type ?? "expense",
    amount: isSplit ? group.reduce((t, p) => t + p.amount, 0) : (draft.amount ?? 0),
    date: draft.date ?? today(),
    payee: draft.payee ?? "",
    categoryId: draft.categoryId ?? "",
    accountId: draft.id ? draft.accountId : (draft.accountId ?? lastAccountId),
    note: draft.note ?? "",
    tags: (draft.tags ?? []).join(", "),
    split: isSplit ? group.map((p) => line(p.categoryId, p.amount)) : null,
  }
}

/**
 * State and actions for the transaction dialog: income sources, remembered
 * payee categories, accounts and splits. The dialog only lays these out.
 */
export function useTransactionForm() {
  const { open, draft } = useUI((s) => s.txDialog)
  const close = useUI((s) => s.closeTransaction)
  const lastAccountId = useUI((s) => s.lastAccountId)
  const setLastAccountId = useUI((s) => s.setLastAccountId)
  const sources = useBudget((s) => s.sources)
  const accounts = useBudget((s) => s.accounts)

  const groupOf = () =>
    draft.id ? splitGroup(useBudget.getState().transactions, { id: draft.id, splitId: draft.splitId }) : []
  const activeLast = accounts.some((a) => a.id === lastAccountId && !a.archived) ? lastAccountId : undefined

  const [form, setForm] = useState<FormState>(() => initial(draft, groupOf(), activeLast))
  const [saveAsSource, setSaveAsSource] = useState(false)
  /** The category was chosen by hand (or came with the transaction), so suggestions leave it alone. */
  const [touched, setTouched] = useState(false)
  const [suggested, setSuggested] = useState(false)
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset only when the dialog opens with a new draft
  useEffect(() => {
    if (!open) return
    setForm(initial(draft, groupOf(), activeLast))
    setSaveAsSource(false)
    setTouched(Boolean(draft.id || draft.categoryId))
    setSuggested(false)
  }, [open, draft])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  /** Name typed: snap to a saved source, or suggest the category used before for this payee. */
  const setPayee = (name: string) =>
    setForm((f) => {
      const { categories, transactions } = useBudget.getState()
      const source = f.type === "income" ? findSource(sources, name) : undefined
      const next = { ...f, payee: name, accountId: f.accountId ?? source?.accountId }
      if (touched) return next
      const fromSource = source ? usableCategory(source, categories) : undefined
      const fromHistory = fromSource ? undefined : suggestCategory(transactions, categories, name, f.type)
      setSuggested(Boolean(fromHistory))
      return { ...next, categoryId: fromSource ?? fromHistory ?? "" }
    })

  /** Picked a saved source: fills name, category, account and (if none typed yet) the usual amount. */
  const pickSource = (source: IncomeSource) => {
    setSuggested(false)
    setForm((f) => ({
      ...f,
      payee: source.name,
      categoryId: usableCategory(source, useBudget.getState().categories) ?? f.categoryId,
      accountId: source.accountId ?? f.accountId,
      amount: f.amount === 0 && source.amount ? source.amount : f.amount,
    }))
  }

  const setCategory = (categoryId: string) => {
    setTouched(true)
    setSuggested(false)
    set("categoryId", categoryId)
  }
  const setType = (type: TxType) => {
    setTouched(false)
    setSuggested(false)
    setForm((f) => ({ ...f, type, categoryId: "", split: null }))
  }

  const startSplit = () => set("split", [line(form.categoryId, form.amount), line()])
  const stopSplit = () => setForm((f) => ({ ...f, categoryId: f.split?.[0]?.categoryId ?? f.categoryId, split: null }))
  const updateLine = (key: string, patch: Partial<SplitPart>) =>
    setForm((f) => ({ ...f, split: f.split?.map((l) => (l.key === key ? { ...l, ...patch } : l)) ?? null }))
  const addLine = () =>
    setForm((f) => ({
      ...f,
      split: [...(f.split ?? []), line("", Math.max(0, splitRemainder(f.amount, f.split ?? [])))],
    }))
  const removeLine = (key: string) => setForm((f) => ({ ...f, split: f.split?.filter((l) => l.key !== key) ?? null }))

  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(form.date)
  const valid = form.amount > 0 && dateOk && (!form.split || splitIsComplete(form.amount, form.split))
  const remainder = form.split ? splitRemainder(form.amount, form.split) : 0

  const submit = () => {
    if (!valid) return
    const { addTransaction, updateTransaction, replaceTransactions, saveSource } = useBudget.getState()
    const categoryId = form.categoryId || UNCATEGORIZED[form.type]
    // Income uses the saved source's exact spelling, so names stay consistent.
    const source = form.type === "income" ? findSource(sources, form.payee) : undefined
    const payee = source?.name ?? form.payee.trim()
    if (form.type === "income" && !source && saveAsSource && payee) {
      saveSource({ name: payee, categoryId, accountId: form.accountId })
    }
    const base = {
      type: form.type,
      date: form.date,
      payee,
      accountId: form.accountId,
      recurringId: draft.recurringId,
      tags: form.tags
        .split(/[,\s]+/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    }
    const note = form.note.trim()
    const group = groupOf()

    if (form.split || group.length > 1) {
      const splitId = newId()
      const parts = form.split
        ? form.split.map((l) => ({
            ...base,
            note: note || undefined,
            categoryId: l.categoryId || UNCATEGORIZED[form.type],
            amount: l.amount,
            splitId,
          }))
        : [{ ...base, note: note || undefined, categoryId, amount: form.amount }]
      replaceTransactions(
        group.map((t) => t.id),
        parts,
      )
      toast.success(form.split ? `Split into ${parts.length} parts` : "Transaction updated")
    } else if (draft.id) {
      // An empty note or account clears it.
      updateTransaction(draft.id, { ...base, categoryId, amount: form.amount, note, accountId: form.accountId ?? "" })
      toast.success("Transaction updated")
    } else {
      addTransaction({ ...base, categoryId, amount: form.amount, note: note || undefined })
      toast.success("Transaction added")
    }
    if (!draft.id) setLastAccountId(form.accountId)
    close()
  }

  const remove = () => {
    const removed = groupOf()
    if (removed.length === 0) return
    useBudget.getState().deleteTransactions(removed.map((t) => t.id))
    toast(removed.length > 1 ? "Split purchase deleted" : "Transaction deleted", {
      action: { label: "Undo", onClick: () => useBudget.getState().addTransactions(removed) },
    })
    close()
  }

  return {
    open,
    close,
    isEdit: Boolean(draft.id),
    form,
    set,
    setType,
    setPayee,
    pickSource,
    setCategory,
    suggested,
    saveAsSource,
    setSaveAsSource,
    split: { start: startSplit, stop: stopSplit, update: updateLine, add: addLine, remove: removeLine, remainder },
    valid,
    submit,
    remove,
    hasAccounts: accounts.some((a) => !a.archived),
  }
}
