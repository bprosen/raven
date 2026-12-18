import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import type { SourceDraft } from "@/components/dialogs/source-dialog"
import { Panel } from "@/components/kit/panel"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { recordedUnder, sortSources } from "@/domain/sources"
import type { IncomeSource } from "@/domain/types"
import { useMoney } from "@/hooks/use-money"
import { useBudget } from "@/store/budget-store"

/** The saved income sources, with how often each has been used. */
export function SourcesPanel({ onEdit }: { onEdit: (draft: SourceDraft) => void }) {
  const sources = useBudget((s) => s.sources)
  const categories = useBudget((s) => s.categories)
  const transactions = useBudget((s) => s.transactions)
  const money = useMoney()

  return (
    <Panel
      flush
      title="Income sources"
      description="Saved names for where your income comes from. Pick one when you add income to keep names consistent."
      action={
        <Button variant="ghost" size="sm" onClick={() => onEdit({})}>
          <Plus /> Add
        </Button>
      }
    >
      {sources.length === 0 ? (
        <p className="border-t border-hairline px-5 py-6 text-sm text-muted-foreground">
          No sources yet. Add your employer or clients here, or save one while adding income.
        </p>
      ) : (
        <ul className="border-t border-hairline">
          {sortSources(sources).map((s) => {
            const used = recordedUnder(transactions, s.name).length
            return (
              <li
                key={s.id}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 border-b border-hairline px-5 py-3 text-sm transition-colors last:border-b-0 hover:bg-muted/30 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_7rem_7rem_2.5rem]"
              >
                <span className="truncate font-medium">{s.name}</span>
                <span className="truncate text-muted-foreground max-md:hidden">
                  {categories.find((c) => c.id === s.categoryId)?.name ?? "Uncategorized"}
                </span>
                <span className="num text-right">{s.amount ? money(s.amount) : "—"}</span>
                <span className="num text-right text-muted-foreground max-md:hidden">
                  {used} {used === 1 ? "payment" : "payments"}
                </span>
                <SourceMenu source={s} onEdit={() => onEdit({ source: s })} />
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

function SourceMenu({ source, onEdit }: { source: IncomeSource; onEdit: () => void }) {
  const remove = useBudget((s) => s.deleteSource)
  const restore = useBudget((s) => s.saveSource)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`${source.name} options`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => {
            const removed = remove(source.id)
            toast(`${source.name} removed`, {
              description: "Past transactions keep their name.",
              action: removed ? { label: "Undo", onClick: () => restore(removed) } : undefined,
            })
          }}
        >
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
