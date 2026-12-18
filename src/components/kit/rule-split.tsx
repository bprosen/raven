import { DataTable } from "@/components/kit/panel"
import { Legend, SegmentedBar } from "@/components/kit/segmented-bar"
import { inMonth, ruleComparison, totals } from "@/domain/calc"
import type { MonthKey } from "@/domain/types"
import { useMoney } from "@/hooks/use-money"
import { GROUP_COLOR, GROUP_LABEL } from "@/lib/labels"
import { useBudget } from "@/store/budget-store"
import { ChartPanel } from "./panel"

/** 50/30/20 (or custom split): the target share of income vs what actually happened. */
export function RuleSplitPanel({ month, className }: { month: MonthKey; className?: string }) {
  const money = useMoney()
  const transactions = useBudget((s) => s.transactions)
  const categories = useBudget((s) => s.categories)
  const rule = useBudget((s) => s.settings.rule)
  const t = totals(inMonth(transactions, month), categories)
  const rows = ruleComparison(t, t.income, rule)
  const unspent = Math.max(0, t.income - t.outflow)

  return (
    <ChartPanel
      className={className}
      title={`${rule.needs} / ${rule.wants} / ${rule.savings}`}
      description="This month's income by bucket, against your target"
      table={
        <DataTable
          columns={["Bucket", "Target", "Actual", "Difference"]}
          rows={rows.map((r) => [
            GROUP_LABEL[r.group],
            money(r.targetAmount, { cents: false }),
            money(r.actualAmount, { cents: false }),
            money(r.actualAmount - r.targetAmount, { cents: false, signed: true }),
          ])}
        />
      }
    >
      <div className="grid gap-4">
        <div className="grid gap-1.5">
          <span className="eyebrow">Target</span>
          <SegmentedBar
            height={14}
            ariaLabel="Target split"
            segments={rows.map((r) => ({
              key: r.group,
              label: GROUP_LABEL[r.group],
              value: r.target,
              color: `color-mix(in oklab, ${GROUP_COLOR[r.group]} 45%, transparent)`,
              detail: money(r.targetAmount, { cents: false }),
              text: "",
            }))}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="eyebrow">Actual</span>
          <SegmentedBar
            ariaLabel="Actual split"
            segments={[
              ...rows.map((r) => ({
                key: r.group,
                label: GROUP_LABEL[r.group],
                value: r.actualAmount,
                color: GROUP_COLOR[r.group],
                detail: money(r.actualAmount, { cents: false }),
              })),
              {
                key: "unspent",
                label: "Not yet spent",
                value: unspent,
                color: "color-mix(in oklab, var(--muted-foreground) 25%, transparent)",
                darkInk: true,
                detail: money(unspent, { cents: false }),
              },
            ]}
          />
        </div>
        <Legend items={rows.map((r) => ({ label: GROUP_LABEL[r.group], color: GROUP_COLOR[r.group] }))} />
        <ul className="grid gap-2.5 border-t border-hairline pt-4 text-sm">
          {rows.map((r) => {
            const diff = r.actual - r.target
            // Over on needs/wants is bad; under on savings is bad.
            const bad = r.group === "savings" ? diff < -0.02 : diff > 0.02
            return (
              <li key={r.group} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ background: GROUP_COLOR[r.group] }} aria-hidden />
                  {GROUP_LABEL[r.group]}
                </span>
                <span className="num flex items-baseline gap-2">
                  <span className="font-medium">{Math.round(r.actual * 100)}%</span>
                  <span className="text-faint">/ {Math.round(r.target * 100)}%</span>
                  <span
                    className="inline-block w-14 text-right text-xs font-medium"
                    style={{ color: bad ? "var(--bad)" : "var(--muted-foreground)" }}
                  >
                    {diff >= 0 ? "+" : "−"}
                    {Math.abs(Math.round(diff * 100))} pts
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </ChartPanel>
  )
}
