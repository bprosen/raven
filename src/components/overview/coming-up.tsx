import { Link } from "@tanstack/react-router"
import { Repeat } from "lucide-react"
import { Panel } from "@/components/kit/panel"
import { Button } from "@/components/ui/button"
import { addDays, formatDate, today } from "@/domain/dates"
import { occurrences } from "@/domain/recurring"
import { useLocale, useMoney } from "@/hooks/use-money"
import { useBudget } from "@/store/budget-store"

/* -------------------------------- Coming up ------------------------------- */

/** The next two weeks of scheduled bills, transfers and paychecks. */
export function ComingUp() {
  const recurring = useBudget((s) => s.recurring)
  const categories = useBudget((s) => s.categories)
  const money = useMoney()
  const locale = useLocale()
  const now = today()
  const until = addDays(now, 14)
  const items = recurring
    .flatMap((r) => occurrences(r, addDays(now, 1), until).map((date) => ({ rule: r, date })))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 7)
  const total = items.filter((i) => i.rule.type === "expense").reduce((a, i) => a + i.rule.amount, 0)

  return (
    <Panel
      tone="amber"
      title="Coming up"
      description={items.length ? `${money(total, { cents: false })} going out on schedule` : undefined}
      action={
        <Button variant="ghost" size="sm" asChild>
          <Link to="/recurring">
            <Repeat /> Rules
          </Link>
        </Button>
      }
    >
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing scheduled in the next two weeks.</p>
      ) : (
        <ol className="-mt-1">
          {items.map(({ rule, date }) => {
            const cat = categories.find((c) => c.id === rule.categoryId)
            const days = Math.round(
              (new Date(`${date}T00:00`).getTime() - new Date(`${now}T00:00`).getTime()) / 86_400_000,
            )
            return (
              <li
                key={`${rule.id}-${date}`}
                className="flex items-center gap-3 border-b border-hairline py-2.5 last:border-b-0"
              >
                <span className="num w-12 shrink-0 text-xs text-muted-foreground">{formatDate(date, locale)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{rule.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {cat?.name ?? "Uncategorized"} · {days === 1 ? "tomorrow" : `in ${days} days`}
                  </span>
                </span>
                <span
                  className="num text-sm font-medium"
                  style={{ color: rule.type === "income" ? "var(--good)" : undefined }}
                >
                  {rule.type === "income" ? "+" : "−"}
                  {money(rule.amount, { cents: false })}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </Panel>
  )
}
