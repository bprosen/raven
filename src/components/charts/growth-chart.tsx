import { Area, CartesianGrid, ComposedChart, XAxis, YAxis } from "recharts"
import { ANIM, AXIS, GRID, useAxisMoney, VerticalFade } from "@/components/charts/chart-utils"
import { MoneyTooltip } from "@/components/charts/money-tooltip"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { formatMonth } from "@/domain/dates"
import { useLocale } from "@/hooks/use-money"

/* ------------------------------ Goals growth ------------------------------ */

export function GrowthChart({ data, height = 240 }: { data: { month: string; total: number }[]; height?: number }) {
  const locale = useLocale()
  const axis = useAxisMoney()
  const series = { total: { label: "Saved", color: "var(--savings)" } }
  return (
    <ChartContainer config={series} className="aspect-auto w-full" style={{ height }}>
      <ComposedChart data={data} margin={{ left: 0, right: 8, top: 12 }}>
        <defs>
          <VerticalFade id="growth-fill" color="var(--savings)" top={0.3} />
        </defs>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="month" {...AXIS} tickFormatter={(m) => formatMonth(m, locale, "short")} minTickGap={16} />
        <YAxis {...AXIS} width={60} tickFormatter={axis} />
        <ChartTooltip
          cursor={{ stroke: "var(--border)" }}
          content={<MoneyTooltip series={series} labelFormatter={(m) => formatMonth(String(m), locale)} />}
        />
        <Area
          dataKey="total"
          type="monotone"
          stroke="var(--savings)"
          strokeWidth={2}
          fill="url(#growth-fill)"
          dot={false}
          activeDot={{ r: 5, strokeWidth: 2.5, stroke: "var(--background)", fill: "var(--savings)" }}
          {...ANIM}
          animationDuration={1100}
        />
      </ComposedChart>
    </ChartContainer>
  )
}
