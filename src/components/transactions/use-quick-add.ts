import { useEffect, useMemo, useState } from "react"
import { today } from "@/domain/dates"
import { suggestCategory } from "@/domain/payees"
import {
  completeQuickEntry,
  emptyQuickFields,
  mergeQuickEntry,
  parseQuickEntry,
  type QuickContext,
  type QuickFields,
} from "@/domain/quick-entry"
import { findSource, usableCategory } from "@/domain/sources"
import type { TxType } from "@/domain/types"
import { UNCATEGORIZED, useBudget } from "@/store/budget-store"
import { useUI } from "@/store/ui-store"

/** Problems about the amount are left to the amount field. */
const isAmountProblem = (p: string) => p === "Add an amount" || p.startsWith("The amount")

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

  const ctx = useMemo<QuickContext>(
    () => ({ today: today(), categories, accounts, sources, transactions }),
    [categories, accounts, sources, transactions],
  )

  const [text, setTextState] = useState("")
  const [fields, setFields] = useState<QuickFields>(() => emptyQuickFields(today(), activeLast))
  /** The fields as they were when the line was started; the line is laid over them. */
  const [base, setBase] = useState<QuickFields | null>(null)
  const [added, setAdded] = useState<string[]>([])

  // Accounts load with the store; offer the last one used once it's known.
  useEffect(() => {
    if (activeLast) setFields((f) => (f.accountId ? f : { ...f, accountId: activeLast }))
  }, [activeLast])

  const entry = text.trim() ? parseQuickEntry(text, ctx) : null
  const problems = entry?.problems.filter((p) => !isAmountProblem(p)) ?? []

  const setText = (next: string) => {
    const start = base ?? fields
    setTextState(next)
    if (!next.trim()) {
      setFields(start)
      setBase(null)
      return
    }
    if (!base) setBase(fields)
    setFields(mergeQuickEntry(start, parseQuickEntry(next, ctx)))
  }

  /** Editing a field directly ends the line: what's in the fields now is what gets saved. */
  const edit = (patch: Partial<QuickFields>) => {
    setFields((f) => ({ ...f, ...patch }))
    setTextState("")
    setBase(null)
  }

  const setPayee = (payee: string) => {
    // A category picked by hand or typed with # stays; a suggested one follows the payee.
    const suggested = fields.categoryReason === "source" || fields.categoryReason === "history"
    const touched = fields.categoryId !== "" && !suggested
    if (touched) return edit({ payee })
    const source = fields.type === "income" ? findSource(sources, payee) : undefined
    const fromSource = source ? usableCategory(source, categories) : undefined
    const fromHistory = fromSource ? undefined : suggestCategory(transactions, categories, payee, fields.type)
    edit({
      payee,
      categoryId: fromSource ?? fromHistory ?? "",
      categoryReason: fromSource ? "source" : fromHistory ? "history" : undefined,
    })
  }
  const setCategory = (categoryId: string) => edit({ categoryId, categoryReason: undefined })
  const setType = (type: TxType) =>
    edit(type === fields.type ? {} : { type, categoryId: "", categoryReason: undefined })

  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(fields.date)
  const ready = fields.amount > 0 && dateOk && problems.length === 0

  const save = () => {
    if (!ready) return false
    const created = useBudget.getState().addTransaction({
      type: fields.type,
      amount: fields.amount,
      date: fields.date,
      payee: fields.payee.trim(),
      categoryId: fields.categoryId || UNCATEGORIZED[fields.type],
      accountId: fields.accountId,
      tags: [],
    })
    useUI.getState().setLastAccountId(fields.accountId)
    setAdded((a) => [created.id, ...a])
    // Keep the fields for the next charge; only the line goes.
    setTextState("")
    setBase(null)
    return true
  }

  const clear = () => {
    setTextState("")
    setBase(null)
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
    save,
    clear,
    details,
    added,
    forget: (id: string) => setAdded((a) => a.filter((x) => x !== id)),
    hasAccounts: accounts.some((a) => !a.archived),
    dirty: text !== "" || fields.amount > 0 || fields.payee !== "" || fields.categoryId !== "",
  }
}
