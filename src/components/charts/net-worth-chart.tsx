import { Area, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts"
import { ANIM, AXIS, GRID, useAxisMoney, VerticalFade } from "@/components/charts/chart-utils"
import { MoneyTooltip } from "@/components/charts/money-tooltip"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import type { NetWorthPoint } from "@/domain/accounts"
import { formatMonth } from "@/domain/dates"
import { useLocale } from "@/hooks/use-money"

export const NET_WORTH_SERIES = {
  netWorth: { label: "Net worth", color: "var(--income)" },
  assets: { label: "Assets", color: "var(--savings)" },
  liabilities: { label: "Debts", color: "var(--spending)" },
}

/** Net worth at each month end, with assets and debts as thin lines behind it. */
export function NetWorthChart({ data, height = 260 }: { data: NetWorthPoint[]; height?: number }) {
  const locale = useLocale()
  const axis = useAxisMoney()
  const series = NET_WORTH_SERIES
  return (
    <ChartContainer config={series} className="aspect-auto w-full" style={{ height }}>
      <ComposedChart data={data} margin={{ left: 0, right: 8, top: 12 }}>
        <defs>
          <VerticalFade id="net-worth-fill" color={series.netWorth.color} top={0.28} />
        </defs>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="month" {...AXIS} tickFormatter={(m) => formatMonth(m, locale, "short")} minTickGap={16} />
        <YAxis {...AXIS} width={64} tickFormatter={axis} />
        <ChartTooltip
          cursor={{ stroke: "var(--border)" }}
          content={<MoneyTooltip series={series} labelFormatter={(m) => formatMonth(String(m), locale)} />}
        />
        <Line
          dataKey="assets"
          type="monotone"
          stroke={series.assets.color}
          strokeWidth={1.5}
          strokeDasharray="4 4"
          dot={false}
          {...ANIM}
        />
        <Line
          dataKey="liabilities"
          type="monotone"
          stroke={series.liabilities.color}
          strokeWidth={1.5}
          strokeDasharray="4 4"
          dot={false}
          {...ANIM}
        />
        <Area
          dataKey="netWorth"
          type="monotone"
          stroke={series.netWorth.color}
          strokeWidth={2}
          fill="url(#net-worth-fill)"
          dot={false}
          activeDot={{ r: 5, strokeWidth: 2.5, stroke: "var(--background)", fill: series.netWorth.color }}
          {...ANIM}
          animationDuration={1100}
        />
      </ComposedChart>
    </ChartContainer>
  )
}
