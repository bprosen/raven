import { motion } from "motion/react"
import { useMemo, useState } from "react"
import { CategoryDonut, toSlices } from "@/components/charts/category-donut"
import { ChartPanel, DataTable } from "@/components/kit/panel"
import { byCategory, inMonth } from "@/domain/calc"
import { useMoney } from "@/hooks/use-money"
import { EASE_OUT } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { useBudget } from "@/store/budget-store"

/* ------------------------------ Where it went ----------------------------- */

export function WhereItWent({ className }: { className?: string }) {
  const transactions = useBudget((s) => s.transactions)
  const categories = useBudget((s) => s.categories)
  const month = useBudget((s) => s.month)
  const money = useMoney()
  const [active, setActive] = useState<number | null>(null)

  const slices = useMemo(() => {
    const spend = byCategory(inMonth(transactions, month), categories).filter((r) => r.category.group !== "savings")
    return toSlices(spend)
  }, [transactions, categories, month])
  const total = slices.reduce((a, s) => a + s.value, 0)

  return (
    <ChartPanel
      className={className}
      tone="amber"
      title="Where it went"
      description="Needs and wants by category this month"
      table={
        <DataTable
          columns={["Category", "Spent", "Share"]}
          rows={slices.map((s) => [s.label, money(s.value), total ? `${Math.round((s.value / total) * 100)}%` : "—"])}
        />
      }
    >
      {slices.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No spending recorded this month yet.</p>
      ) : (
        <div className="grid items-center gap-6 md:grid-cols-[auto_1fr]">
          <CategoryDonut slices={slices} active={active} onActive={setActive} />
          <ul className="grid gap-1" onMouseLeave={() => setActive(null)}>
            {slices.map((s, i) => (
              <li key={s.key}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className={cn(
                    "grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    active === i ? "bg-muted" : "hover:bg-muted/50",
                  )}
                >
                  <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate">{s.label}</span>
                    <span className="mt-1 block h-1 overflow-hidden rounded-full bg-muted">
                      <motion.span
                        className="block h-full rounded-full"
                        style={{ background: s.color }}
                        initial={{ width: 0 }}
                        animate={{ width: `${total ? (s.value / total) * 100 : 0}%` }}
                        transition={{ duration: 1, ease: EASE_OUT, delay: 0.4 + i * 0.05 }}
                      />
                    </span>
                  </span>
                  <span className="num text-right font-medium">
                    {money(s.value, { cents: false })}
                    <span className="block text-[0.7rem] font-normal text-faint">
                      {total ? Math.round((s.value / total) * 100) : 0}%
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartPanel>
  )
}
