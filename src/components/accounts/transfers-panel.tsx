import { ArrowRight, Pencil, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Panel } from "@/components/kit/panel"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/domain/dates"
import type { Transfer } from "@/domain/types"
import { useLocale, useMoney } from "@/hooks/use-money"
import { useBudget } from "@/store/budget-store"

const PAGE = 8

/** Recent transfers between accounts, newest first. */
export function TransfersPanel({ onEdit }: { onEdit: (transfer: Transfer) => void }) {
  const transfers = useBudget((s) => s.transfers)
  const accounts = useBudget((s) => s.accounts)
  const remove = useBudget((s) => s.deleteTransfer)
  const restore = useBudget((s) => s.saveTransfer)
  const money = useMoney()
  const locale = useLocale()
  const [limit, setLimit] = useState(PAGE)
  const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? "Unknown account"

  return (
    <Panel flush title="Transfers" description="Money moved between your accounts. Not counted as income or spending.">
      {transfers.length === 0 ? (
        <p className="border-t border-hairline px-5 py-6 text-sm text-muted-foreground">
          No transfers yet. Use one for card payments or moving money into savings.
        </p>
      ) : (
        <ul className="border-t border-hairline">
          {transfers.slice(0, limit).map((t) => (
            <li
              key={t.id}
              className="group flex items-center gap-3 border-b border-hairline px-5 py-2.5 text-sm transition-colors last:border-b-0 hover:bg-muted/30"
            >
              <span className="w-20 shrink-0 text-xs text-muted-foreground">{formatDate(t.date, locale)}</span>
              <span className="flex min-w-0 flex-1 items-center gap-1.5">
                <span className="truncate">{name(t.fromAccountId)}</span>
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-label="to" />
                <span className="truncate">{name(t.toAccountId)}</span>
                {t.note && <span className="truncate text-xs text-muted-foreground max-sm:hidden">· {t.note}</span>}
              </span>
              <span className="num font-medium">{money(t.amount)}</span>
              <span className="flex opacity-60 transition-opacity group-hover:opacity-100">
                <Button variant="ghost" size="icon-sm" aria-label="Edit transfer" onClick={() => onEdit(t)}>
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Delete transfer"
                  onClick={() => {
                    const removed = remove(t.id)
                    toast("Transfer deleted", {
                      action: removed ? { label: "Undo", onClick: () => restore(removed) } : undefined,
                    })
                  }}
                >
                  <Trash2 />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {transfers.length > limit && (
        <div className="border-t border-hairline px-5 py-2">
          <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + PAGE * 3)}>
            Show more ({transfers.length - limit} older)
          </Button>
        </div>
      )}
    </Panel>
  )
}
