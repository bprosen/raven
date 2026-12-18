import { CircleAlert, Download } from "lucide-react"
import { useId, useMemo, useState } from "react"
import { toast } from "sonner"
import { Segmented } from "@/components/kit/segmented"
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  type Backup,
  backupFileName,
  countSections,
  describeBackup,
  type ExportOptions,
  exportData,
  SECTIONS,
  type Section,
  type TxKind,
} from "@/domain/backup"
import { currentMonth, firstDay, formatMonth, lastDay, monthDiff, monthOf, monthRange, today } from "@/domain/dates"
import type { BudgetData, MonthKey } from "@/domain/types"
import { useBudgetData } from "@/hooks/use-budget-data"
import { useBudget } from "@/store/budget-store"

const SECTION_LABEL: Record<Section, string> = {
  transactions: "Transactions",
  transfers: "Transfers",
  budgets: "Monthly budgets",
  sources: "Income sources",
  recurring: "Recurring rules",
  goals: "Goals",
  categories: "Categories",
  accounts: "Accounts",
  settings: "Settings",
}

type PeriodKind = "all" | "months" | "dates"

interface Form {
  period: PeriodKind
  fromMonth: MonthKey
  toMonth: MonthKey
  fromDate: string
  toDate: string
  sections: Section[]
  txKind: TxKind
}

const initialForm = (): Form => ({
  period: "all",
  fromMonth: currentMonth(),
  toMonth: currentMonth(),
  fromDate: firstDay(currentMonth()),
  toDate: today(),
  sections: [...SECTIONS],
  txKind: "all",
})

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** The form as export options, or why it can't export yet. */
function toOptions(f: Form): { options: ExportOptions } | { error: string } {
  if (f.sections.length === 0) return { error: "Choose at least one kind of data." }
  const base = { sections: f.sections, txKind: f.txKind }
  if (f.period === "all") return { options: base }
  const [from, to] = f.period === "months" ? [firstDay(f.fromMonth), lastDay(f.toMonth)] : [f.fromDate, f.toDate]
  if (!DATE.test(from) || !DATE.test(to)) return { error: "Enter a start and an end date." }
  if (from > to) return { error: "The start comes after the end." }
  return { options: { ...base, from, to } }
}

/** Months to pick from, newest first: the oldest dated record up to this month or the newest record. */
function monthChoices(data: BudgetData): MonthKey[] {
  const months = [
    currentMonth(),
    ...data.transactions.map((t) => monthOf(t.date)),
    ...data.transfers.map((t) => monthOf(t.date)),
    ...Object.keys(data.budgets),
  ].sort()
  const first = months[0] ?? currentMonth()
  const last = months.at(-1) ?? currentMonth()
  return monthRange(last, monthDiff(first, last) + 1).reverse()
}

function download(backup: Backup) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }))
  const link = document.createElement("a")
  link.href = url
  link.download = backupFileName(backup, today())
  link.click()
  URL.revokeObjectURL(url)
}

/** Exports everything (a full backup) or chosen kinds of data over a period. */
export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useBudgetData()
  const [form, setForm] = useState(initialForm)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))
  const includeId = useId()

  const months = useMemo(() => monthChoices(data), [data])
  const result = useMemo(() => toOptions(form), [form])
  const options = "options" in result ? result.options : null
  const { from, to } = options ?? {}
  const counts = useMemo(() => countSections(data, { from, to, txKind: form.txKind }), [data, from, to, form.txKind])
  const preview = useMemo(() => (options ? exportData(data, options, new Date()) : null), [data, options])
  const empty = form.sections.every((s) => counts[s] === 0)
  const allChosen = form.sections.length === SECTIONS.length

  const toggle = (s: Section, on: boolean) =>
    set(
      "sections",
      SECTIONS.filter((x) => (x === s ? on : form.sections.includes(x))),
    )

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!options || empty) return
    const backup = exportData(data, options, new Date())
    download(backup)
    toast.success(backup.scope.kind === "full" ? "Backup downloaded" : "Export downloaded")
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Export data</DialogTitle>
            <DialogDescription>
              Choose a period and what to include. Everything for all time makes a full backup.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2.5">
            <Segmented
              ariaLabel="Period"
              stretch
              value={form.period}
              onChange={(v) => set("period", v)}
              options={[
                { value: "all", label: "All time" },
                { value: "months", label: "Months" },
                { value: "dates", label: "Dates" },
              ]}
            />
            {form.period === "months" && (
              <div className="grid grid-cols-2 gap-3">
                <MonthField
                  id="export-from-month"
                  label="From"
                  months={months}
                  value={form.fromMonth}
                  onChange={(m) => set("fromMonth", m)}
                />
                <MonthField
                  id="export-to-month"
                  label="To"
                  months={months}
                  value={form.toMonth}
                  onChange={(m) => set("toMonth", m)}
                />
              </div>
            )}
            {form.period === "dates" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="export-from-date">From</Label>
                  <Input
                    id="export-from-date"
                    type="date"
                    value={form.fromDate}
                    onChange={(e) => set("fromDate", e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="export-to-date">To</Label>
                  <Input
                    id="export-to-date"
                    type="date"
                    value={form.toDate}
                    onChange={(e) => set("toDate", e.target.value)}
                  />
                </div>
              </div>
            )}
            {form.period !== "all" && (
              <p className="text-xs text-muted-foreground">
                The period limits transactions, transfers and monthly budgets. Everything else is exported whole.
              </p>
            )}
          </div>

          <div className="grid gap-2.5">
            <div className="flex items-center justify-between">
              <span id={includeId} className="text-sm font-medium">
                Include
              </span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => set("sections", allChosen ? [] : [...SECTIONS])}
              >
                {allChosen ? "Clear all" : "Select all"}
              </Button>
            </div>
            <fieldset
              aria-labelledby={includeId}
              className="grid min-w-0 gap-x-6 gap-y-2.5 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-5"
            >
              {SECTIONS.map((s) => (
                <Label key={s} className="flex items-center gap-2.5 font-normal">
                  <Checkbox checked={form.sections.includes(s)} onCheckedChange={(c) => toggle(s, c === true)} />
                  <span className="flex-1 text-sm">{SECTION_LABEL[s]}</span>
                  {s !== "settings" && <span className="num text-xs text-muted-foreground">{counts[s]}</span>}
                </Label>
              ))}
            </fieldset>
            {form.sections.includes("transactions") && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-sm text-muted-foreground">Which transactions</span>
                <Segmented
                  ariaLabel="Which transactions"
                  size="sm"
                  value={form.txKind}
                  onChange={(v) => set("txKind", v)}
                  options={[
                    { value: "all", label: "All" },
                    { value: "income", label: "Income" },
                    { value: "expense", label: "Spending" },
                  ]}
                />
              </div>
            )}
          </div>

          <Summary
            problem={"error" in result ? result.error : empty ? "Nothing to export for this period." : null}
            preview={preview}
          />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!options || empty}>
              <Download /> Export
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** What the export will hold and what importing it does, or why it can't export. */
function Summary({ problem, preview }: { problem: string | null; preview: Backup | null }) {
  return (
    <div className="grid gap-1 rounded-lg bg-muted px-3 py-2.5 text-sm" aria-live="polite">
      {problem || !preview ? (
        <p className="flex items-center gap-2">
          <CircleAlert className="size-4 shrink-0 text-muted-foreground" aria-hidden /> {problem}
        </p>
      ) : preview.scope.kind === "full" ? (
        <>
          <p>Full backup of {describeBackup(preview)}.</p>
          <p className="text-xs text-muted-foreground">Importing it replaces all data.</p>
        </>
      ) : (
        <>
          <p>Exports {describeBackup(preview)}.</p>
          <p className="text-xs text-muted-foreground">
            Importing it adds these to existing data and updates records that share an id. Nothing is removed.
          </p>
        </>
      )}
    </div>
  )
}

function MonthField({
  id,
  label,
  months,
  value,
  onChange,
}: {
  id: string
  label: string
  months: MonthKey[]
  value: MonthKey
  onChange: (month: MonthKey) => void
}) {
  const locale = useBudget((s) => s.settings.locale)
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value}
        onValueChange={(v) => {
          const picked = months.find((m) => m === v)
          if (picked) onChange(picked)
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {months.map((m) => (
            <SelectItem key={m} value={m}>
              {formatMonth(m, locale)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
