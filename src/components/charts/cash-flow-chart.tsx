import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts"
import { ANIM, AXIS, GRID, useAxisMoney } from "@/components/charts/chart-utils"
import { MoneyTooltip } from "@/components/charts/money-tooltip"
import { Legend } from "@/components/kit/segmented-bar"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import type { MonthPoint } from "@/domain/calc"
import { formatMonth } from "@/domain/dates"
import { useLocale, useMoney } from "@/hooks/use-money"

/* -------------------------------- Cash flow ------------------------------- */

export const CASH_SERIES = {
  income: { label: "Income", color: "var(--income)" },
  spending: { label: "Spending", color: "var(--spending)" },
  net: { label: "Left over", color: "var(--foreground)" },
}

export function CashFlowChart({ data, height = 300 }: { data: MonthPoint[]; height?: number }) {
  const locale = useLocale()
  const money = useMoney()
  const axis = useAxisMoney()
  return (
    <div className="space-y-3">
      <Legend
        items={[
          CASH_SERIES.income,
          CASH_SERIES.spending,
          { label: "Left over", color: "var(--foreground)", shape: "line" },
        ]}
      />
      <ChartContainer config={CASH_SERIES} className="aspect-auto w-full" style={{ height }}>
        <ComposedChart data={data} barGap={3} margin={{ left: 0, right: 4, top: 12 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="month" {...AXIS} tickFormatter={(m) => formatMonth(m, locale, "short")} />
          <YAxis {...AXIS} width={60} tickFormatter={axis} />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={
              <MoneyTooltip
                series={CASH_SERIES}
                labelFormatter={(m) => formatMonth(String(m), locale)}
                footer={(p) => {
                  // Safe: this chart is only ever given MonthPoint rows, which Recharts echoes back untyped.
                  const point = p[0]?.payload as MonthPoint | undefined
                  if (!point) return null
                  return (
                    <div className="grid gap-1 text-muted-foreground">
                      <div className="flex justify-between gap-4">
                        <span>Saved & invested</span>
                        <span className="num text-foreground">{money(point.savings)}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span>Savings rate</span>
                        <span className="num text-foreground">{Math.round(point.savingsRate * 100)}%</span>
                      </div>
                    </div>
                  )
                }}
              />
            }
          />
          <Bar dataKey="income" fill="var(--income)" radius={[3, 3, 0, 0]} maxBarSize={14} {...ANIM} />
          <Bar dataKey="spending" fill="var(--spending)" radius={[3, 3, 0, 0]} maxBarSize={14} {...ANIM} />
          <Line
            dataKey="net"
            type="monotone"
            stroke="var(--foreground)"
            strokeOpacity={0.7}
            strokeWidth={2}
            dot={{ r: 2.5, fill: "var(--background)", strokeWidth: 1.5 }}
            activeDot={{ r: 4.5, strokeWidth: 2, stroke: "var(--background)", fill: "var(--foreground)" }}
            {...ANIM}
            animationBegin={150}
          />
        </ComposedChart>
      </ChartContainer>
    </div>
  )
}
