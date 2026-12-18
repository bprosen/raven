import { Repeat, Split } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useMemo } from "react"
import { IconTile } from "@/components/kit/item-icon"
import { Checkbox } from "@/components/ui/checkbox"
import { parseISODate } from "@/domain/dates"
import type { Account, Category, ISODate, Transaction } from "@/domain/types"
import { useLocale, useMoney } from "@/hooks/use-money"
import { cn } from "@/lib/utils"
import { useUI } from "@/store/ui-store"

export type Row = Transaction & { category?: Category; account?: Account }

/* --------------------------------- Ledger --------------------------------- */

export function Ledger({
  rows,
  byDay,
  selected,
  onToggle,
}: {
  rows: Row[]
  byDay: boolean
  selected: Set<string>
  onToggle: (id: string) => void
}) {
  const money = useMoney()
  const locale = useLocale()
  const groups = useMemo(() => {
    const out: { date: ISODate | null; rows: Row[] }[] = []
    if (!byDay) return [{ date: null, rows }]
    for (const r of rows) {
      const last = out[out.length - 1]
      if (last && last.date === r.date) last.rows.push(r)
      else out.push({ date: r.date, rows: [r] })
    }
    return out
  }, [rows, byDay])

  return (
    <div>
      {groups.map((g) => {
        const net = g.rows.reduce((a, r) => a + (r.type === "income" ? r.amount : -r.amount), 0)
        return (
          <section key={g.date ?? "all"} aria-label={g.date ?? "Transactions"}>
            {g.date && (
              <header className="sticky top-[5.25rem] z-[1] flex items-center justify-between border-b border-hairline bg-popover/80 px-5 py-2">
                <span className="text-xs font-semibold">
                  {parseISODate(g.date).toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" })}
                </span>
                <span className="num text-xs text-muted-foreground">{money(net, { signed: true })}</span>
              </header>
            )}
            <ul>
              <AnimatePresence initial={false}>
                {g.rows.map((r) => (
                  <LedgerRow
                    key={r.id}
                    row={r}
                    selected={selected.has(r.id)}
                    anySelected={selected.size > 0}
                    onToggle={() => onToggle(r.id)}
                    showDate={!byDay}
                  />
                ))}
              </AnimatePresence>
            </ul>
          </section>
        )
      })}
    </div>
  )
}

export function LedgerRow({
  row,
  selected,
  anySelected,
  onToggle,
  showDate,
}: {
  row: Row
  selected: boolean
  anySelected: boolean
  onToggle: () => void
  showDate: boolean
}) {
  const money = useMoney()
  const locale = useLocale()
  const openTx = useUI((s) => s.openTransaction)
  const tags = row.tags.filter((t) => t !== "recurring")
  return (
    <motion.li
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      className={cn(
        "group relative flex items-center gap-3 border-b border-hairline px-3 py-2.5 transition-colors last:border-b-0 hover:bg-muted/40 sm:px-5",
        selected && "bg-accent/40 hover:bg-accent/50",
      )}
    >
      <div
        className={cn(
          "transition-opacity",
          anySelected || selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100",
        )}
      >
        <Checkbox checked={selected} onCheckedChange={onToggle} aria-label={`Select ${row.payee || "transaction"}`} />
      </div>
      <button
        type="button"
        onClick={() => openTx(row)}
        className="flex min-w-0 flex-1 items-center gap-3 text-left outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
      >
        <IconTile icon={row.category?.icon ?? "tag"} className="size-9" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 truncate text-sm font-medium">
            {row.payee || row.category?.name || "—"}
            {row.recurringId && <Repeat className="size-3 shrink-0 text-faint" aria-label="Recurring" />}
            {row.splitId && <Split className="size-3 shrink-0 text-faint" aria-label="Part of a split" />}
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            {showDate && (
              <span className="num shrink-0">
                {parseISODate(row.date).toLocaleDateString(locale, { month: "short", day: "numeric" })} ·
              </span>
            )}
            <span className="truncate">{row.category?.name ?? "Uncategorized"}</span>
            {row.account && <span className="hidden truncate sm:inline">· {row.account.name}</span>}
            {row.note && <span className="hidden truncate text-faint sm:inline">· {row.note}</span>}
            {tags.map((t) => (
              <span key={t} className="hidden rounded-full border border-border px-1.5 text-[0.65rem] sm:inline">
                #{t}
              </span>
            ))}
          </span>
        </span>
        <span
          className="num shrink-0 text-right text-[0.95rem] font-semibold"
          style={{ color: row.type === "income" ? "var(--good)" : undefined }}
        >
          {row.type === "income" ? "+" : "−"}
          {money(row.amount)}
        </span>
      </button>
    </motion.li>
  )
}
