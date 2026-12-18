import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { ANIM, AXIS, useAxisMoney } from "@/components/charts/chart-utils"
import { MoneyTooltip } from "@/components/charts/money-tooltip"
import { Legend } from "@/components/kit/segmented-bar"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"

/* ---------------------------- Budget vs actual ---------------------------- */

export const BVA_SERIES = {
  budget: { label: "Budget", color: "color-mix(in oklab, var(--muted-foreground) 40%, transparent)" },
  spent: { label: "Spent", color: "var(--spending)" },
}

export function BudgetVsActualChart({ data }: { data: { name: string; budget: number; spent: number }[] }) {
  const axis = useAxisMoney()
  const height = Math.max(220, data.length * 36 + 40)
  return (
    <div className="space-y-3">
      <Legend items={Object.values(BVA_SERIES)} />
      <ChartContainer config={BVA_SERIES} className="aspect-auto w-full" style={{ height }}>
        <BarChart data={data} layout="vertical" barGap={3} margin={{ left: 4, right: 12 }}>
          <CartesianGrid stroke="var(--gridline)" horizontal={false} />
          <XAxis type="number" {...AXIS} tickFormatter={axis} />
          <YAxis type="category" dataKey="name" {...AXIS} width={124} />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={<MoneyTooltip series={BVA_SERIES} />}
          />
          <Bar dataKey="budget" fill={BVA_SERIES.budget.color} radius={[0, 3, 3, 0]} maxBarSize={8} {...ANIM} />
          <Bar
            dataKey="spent"
            fill="var(--spending)"
            radius={[2, 6, 6, 2]}
            maxBarSize={10}
            {...ANIM}
            animationBegin={0}
          />
        </BarChart>
      </ChartContainer>
    </div>
  )
}
