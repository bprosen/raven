import { Tag, Trash2, X } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { CategorySelect } from "@/components/kit/category-select"
import { Button } from "@/components/ui/button"
import { spring } from "@/lib/motion"
import { useBudget } from "@/store/budget-store"

/* -------------------------------- Bulk bar -------------------------------- */

/** Floats up from the bottom while rows are selected. */
export function BulkBar({ selected, onDone }: { selected: Set<string>; onDone: () => void }) {
  const categories = useBudget((s) => s.categories)
  const update = useBudget((s) => s.updateTransaction)
  const remove = useBudget((s) => s.deleteTransactions)
  const ids = [...selected]
  return (
    <AnimatePresence>
      {ids.length > 0 && (
        <motion.div
          initial={{ y: 80, opacity: 0, scale: 0.95 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 80, opacity: 0, scale: 0.95 }}
          transition={spring}
          className="fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-xl flex-wrap items-center gap-2 rounded-xl border border-border bg-popover p-2 pl-4 shadow-(--overlay-shadow) lg:bottom-6"
          role="toolbar"
          aria-label="Selected transactions"
        >
          <span className="text-sm font-medium">
            <span className="num">{ids.length}</span> selected
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Tag className="size-4 text-muted-foreground" aria-hidden />
            <CategorySelect
              className="h-8 w-44"
              placeholder="Recategorize…"
              value={null}
              onChange={(categoryId) => {
                const cat = categories.find((c) => c.id === categoryId)
                for (const id of ids) update(id, { categoryId, ...(cat ? { type: cat.type } : {}) })
                toast.success(`Moved ${ids.length} to ${cat?.name}`)
                onDone()
              }}
            />
            <Button
              size="sm"
              variant="destructive"
              onClick={() => {
                const removed = useBudget.getState().transactions.filter((t) => selected.has(t.id))
                remove(ids)
                onDone()
                toast(`Deleted ${removed.length} transaction${removed.length === 1 ? "" : "s"}`, {
                  action: { label: "Undo", onClick: () => useBudget.getState().addTransactions(removed) },
                })
              }}
            >
              <Trash2 /> Delete
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label="Clear selection" onClick={onDone}>
              <X />
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
