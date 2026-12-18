import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, XAxis, YAxis } from "recharts"
import { ANIM, AXIS, GRID, useAxisMoney, VerticalFade } from "@/components/charts/chart-utils"
import { MoneyTooltip } from "@/components/charts/money-tooltip"
import { Legend } from "@/components/kit/segmented-bar"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import type { PacePoint } from "@/domain/calc"

/* ------------------------------ Spending pace ----------------------------- */

export const PACE_SERIES = {
  actual: { label: "This month", color: "var(--spending)" },
  pace: { label: "Budget pace", color: "var(--muted-foreground)" },
  lastMonth: { label: "Last month", color: "var(--faint)" },
}

export function SpendingPaceChart({ data, height = 260 }: { data: PacePoint[]; height?: number }) {
  const axis = useAxisMoney()
  const lastActual = [...data].reverse().find((d) => d.actual !== null)
  return (
    <div className="space-y-3">
      <Legend
        items={[
          { ...PACE_SERIES.actual, shape: "line" },
          { ...PACE_SERIES.pace, shape: "dashed" },
          { label: "Last month", color: "var(--faint)", shape: "line" },
        ]}
      />
      <ChartContainer config={PACE_SERIES} className="aspect-auto w-full" style={{ height }}>
        <ComposedChart data={data} margin={{ left: 0, right: 12, top: 12 }}>
          <defs>
            <VerticalFade id="pace-fill" color="var(--spending)" top={0.28} />
          </defs>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="day" {...AXIS} interval="preserveStartEnd" minTickGap={24} />
          <YAxis {...AXIS} width={60} tickFormatter={axis} />
          <ChartTooltip
            cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
            content={<MoneyTooltip series={PACE_SERIES} labelFormatter={(d) => `Day ${d}`} />}
          />
          <Line
            dataKey="lastMonth"
            type="monotone"
            stroke="var(--faint)"
            strokeOpacity={0.6}
            strokeWidth={1.25}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            dataKey="pace"
            stroke="var(--muted-foreground)"
            strokeWidth={1.25}
            strokeDasharray="5 5"
            dot={false}
            isAnimationActive={false}
          />
          <Area
            dataKey="actual"
            type="monotone"
            stroke="var(--spending)"
            strokeWidth={2}
            fill="url(#pace-fill)"
            connectNulls={false}
            dot={false}
            activeDot={{ r: 5, strokeWidth: 2.5, stroke: "var(--background)", fill: "var(--spending)" }}
            {...ANIM}
            animationDuration={1100}
          />
          {lastActual && (
            <ReferenceLine
              x={lastActual.day}
              stroke="var(--border)"
              label={{ value: "Today", position: "insideTopRight", fill: "var(--faint)", fontSize: 10 }}
            />
          )}
        </ComposedChart>
      </ChartContainer>
    </div>
  )
}
