import { ItemIcon } from "@/components/kit/item-icon"
import { Meter, StatusLabel } from "@/components/kit/progress"
import type { budgetRows } from "@/domain/calc"
import { useMoney } from "@/hooks/use-money"

/* --------------------------------- Health --------------------------------- */

export function HealthList({ rows, progress }: { rows: ReturnType<typeof budgetRows>; progress: number }) {
  const money = useMoney()
  const attention = rows
    .filter((r) => r.category.group !== "savings" && (r.budget > 0 || r.spent > 0))
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 6)
  if (attention.length === 0) return <p className="text-sm text-muted-foreground">No budgets set for this month.</p>
  return (
    <ul className="grid gap-4">
      {attention.map((r, i) => (
        <li key={r.category.id} className="grid gap-2">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <ItemIcon icon={r.category.icon} className="text-muted-foreground" />
              <span className="truncate">{r.category.name}</span>
            </span>
            <span className="num shrink-0 text-muted-foreground">
              <span className="font-medium text-foreground">{money(r.spent, { cents: false })}</span> /{" "}
              {money(r.budget, { cents: false })}
            </span>
          </div>
          <Meter ratio={r.ratio} status={r.status} pace={progress} delay={0.3 + i * 0.06} />
          <StatusLabel status={r.status} />
        </li>
      ))}
    </ul>
  )
}
