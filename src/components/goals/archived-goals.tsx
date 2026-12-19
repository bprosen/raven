import { ArchiveRestore } from "lucide-react"
import { Panel } from "@/components/kit/panel"
import { Button } from "@/components/ui/button"
import type { Goal } from "@/domain/types"
import { useMoney } from "@/hooks/use-money"
import { useBudget } from "@/store/budget-store"

export function ArchivedGoals({ goals }: { goals: Goal[] }) {
  const money = useMoney()
  const update = useBudget((s) => s.updateGoal)
  return (
    <Panel title="Archived" description="Hidden from totals. Restore any time.">
      <ul className="grid gap-2">
        {goals.map((g) => (
          <li
            key={g.id}
            className="flex items-center justify-between gap-3 border-b border-border py-2.5 text-sm last:border-b-0"
          >
            <span className="truncate">
              {g.name} <span className="text-muted-foreground">· target {money(g.target, { cents: false })}</span>
            </span>
            <Button variant="ghost" size="sm" onClick={() => update(g.id, { archived: undefined })}>
              <ArchiveRestore /> Restore
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
