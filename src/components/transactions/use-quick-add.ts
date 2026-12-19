import { useRouter } from "@tanstack/react-router"
import { useCallback, useEffect, useMemo, useState } from "react"
import { PAYEE_MAX } from "@/components/dialogs/payee-field"
import { today } from "@/domain/dates"
import { suggestForPayee } from "@/domain/payees"
import {
  completeQuickEntry,
  emptyQuickFields,
  mergeQuickEntry,
  parseQuickEntry,
  type QuickFields,
  quickContext,
} from "@/domain/quick-entry"
import { transactionSchema } from "@/domain/schemas"
import type { Transaction, TxType } from "@/domain/types"
import { UNCATEGORIZED, useBudget } from "@/store/budget-store"
import { useUI } from "@/store/ui-store"

const newTransactionSchema = transactionSchema.omit({ id: true })

/** What the fields would save as. */
const toTransaction = (f: QuickFields): Omit<Transaction, "id"> => ({
  type: f.type,
  amount: f.amount,
  date: f.date,
  payee: f.payee.trim(),
  categoryId: f.categoryId || UNCATEGORIZED[f.type],
  accountId: f.accountId,
  tags: [],
})

const sameTransaction = (a: QuickFields, b: QuickFields) => {
  const x = toTransaction(a)
  const y = toTransaction(b)
  return (
    x.type === y.type &&
    x.amount === y.amount &&
    x.date === y.date &&
    x.payee.toLowerCase() === y.payee.toLowerCase() &&
    x.categoryId === y.categoryId &&
    x.accountId === y.accountId
  )
}

/** Reasons the server would refuse it, checked here so a bad write never reaches the sync queue. */
function invalidReasons(f: QuickFields): string[] {
  if (f.amount <= 0) return []
  const result = newTransactionSchema.safeParse(toTransaction(f))
  if (result.success) return []
  const fields = new Set(result.error.issues.map((i) => String(i.path[0])))
  const out: string[] = []
  if (fields.has("amount")) out.push("The amount is too large")
  if (fields.has("payee")) out.push(`The payee is too long (${PAYEE_MAX} characters at most)`)
  if (fields.has("date")) out.push("Pick a date")
  if (out.length === 0) out.push("This can't be saved as it is")
  return out
}

/**
 * State for quick add. The line fills the fields as you type; the fields can
 * also be edited directly. Adding keeps the fields, so the next charge at the
 * same place only needs a new amount or day.
 */
export function useQuickAdd() {
  const categories = useBudget((s) => s.categories)
  const accounts = useBudget((s) => s.accounts)
  const sources = useBudget((s) => s.sources)
  const transactions = useBudget((s) => s.transactions)
  const lastAccountId = useUI((s) => s.lastAccountId)
  const activeLast = accounts.some((a) => a.id === lastAccountId && !a.archived) ? lastAccountId : undefined

  const ctx = useMemo(
    () => quickContext({ today: today(), categories, accounts, sources, transactions }),
    [categories, accounts, sources, transactions],
  )

  const [text, setTextState] = useState("")
  const [fields, setFields] = useState<QuickFields>(() => emptyQuickFields(today(), activeLast))
  /** The fields as they were when the line was started; the line is laid over them. */
  const [base, setBase] = useState<QuickFields | null>(null)
  /** Problems with the line itself (an unknown #category or @account). */
  const [lineProblems, setLineProblems] = useState<string[]>([])
  const [added, setAdded] = useState<string[]>([])
  /** The fields as last added, to catch an accidental second Enter. */
  const [lastSaved, setLastSaved] = useState<QuickFields | null>(null)
  /** Asked once about adding the same thing again; the next Add goes through. */
  const [repeatAsked, setRepeatAsked] = useState(false)

  // Accounts load with the store; offer the last one used once it's known.
  useEffect(() => {
    if (activeLast) setFields((f) => (f.accountId ? f : { ...f, accountId: activeLast }))
  }, [activeLast])

  const setText = (next: string) => {
    const start = base ?? fields
    setTextState(next)
    setRepeatAsked(false)
    if (!next.trim()) {
      setFields(start)
      setBase(null)
      setLineProblems([])
      return
    }
    if (!base) setBase(fields)
    const entry = parseQuickEntry(next, ctx, start.type)
    setLineProblems(entry.problems)
    setFields(mergeQuickEntry(start, entry))
  }

  /** Editing a field directly ends the line: what's in the fields now is what gets saved. */
  const edit = (patch: Partial<QuickFields>) => {
    setFields((f) => ({ ...f, ...patch }))
    setTextState("")
    setBase(null)
    setLineProblems([])
    setRepeatAsked(false)
  }

  const setPayee = (payee: string) => {
    // A category picked by hand or typed with # stays; a suggested one follows the payee.
    const suggested = fields.categoryReason === "source" || fields.categoryReason === "history"
    if (fields.categoryId !== "" && !suggested) return edit({ payee })
    const suggestion = suggestForPayee({ transactions, categories, sources }, payee, fields.type)
    edit({ payee, categoryId: suggestion?.categoryId ?? "", categoryReason: suggestion?.reason })
  }
  const setCategory = (categoryId: string) => edit({ categoryId, categoryReason: undefined })
  const setType = (type: TxType) =>
    edit(type === fields.type ? {} : { type, categoryId: "", categoryReason: undefined })

  const problems = [...lineProblems, ...invalidReasons(fields)]
  const ready = fields.amount > 0 && problems.length === 0
  const isRepeat = lastSaved !== null && sameTransaction(fields, lastSaved)

  const save = () => {
    if (!ready) return
    if (isRepeat && !repeatAsked) {
      setRepeatAsked(true)
      return
    }
    const created = useBudget.getState().addTransaction(toTransaction(fields))
    useUI.getState().setLastAccountId(fields.accountId)
    setAdded((a) => [created.id, ...a])
    setLastSaved(fields)
    setRepeatAsked(false)
    // Keep the fields for the next charge; only the line goes.
    setTextState("")
    setBase(null)
    setLineProblems([])
  }

  const clear = () => {
    setTextState("")
    setBase(null)
    setLineProblems([])
    setRepeatAsked(false)
    setFields(emptyQuickFields(today(), activeLast))
  }

  const details = () =>
    useUI.getState().openTransaction({
      type: fields.type,
      amount: fields.amount || undefined,
      date: fields.date,
      payee: fields.payee,
      categoryId: fields.categoryId || undefined,
      accountId: fields.accountId,
    })

  return {
    text,
    setText,
    complete: () => completeQuickEntry(text, ctx),
    fields,
    edit,
    setPayee,
    setCategory,
    setType,
    problems,
    ready,
    /** The fields match what was just added. */
    isRepeat,
    /** The user has been asked once; the next Add adds it again. */
    repeatAsked,
    save,
    clear,
    details,
    added,
    forget: (id: string) => setAdded((a) => a.filter((x) => x !== id)),
    hasAccounts: accounts.some((a) => !a.archived),
    dirty: text !== "" || fields.amount > 0 || fields.payee !== "" || fields.categoryId !== "",
  }
}

/**
 * Jumps to the quick-add line (the A shortcut and the palette command). Stays
 * put on the Transactions page so its filters in the URL are kept.
 */
export function useOpenQuickAdd() {
  const router = useRouter()
  return useCallback(() => {
    useUI.getState().requestQuickAdd()
    if (router.state.location.pathname !== "/transactions") router.navigate({ to: "/transactions" })
  }, [router])
}
