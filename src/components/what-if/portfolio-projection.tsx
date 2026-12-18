import { useState } from "react"
import { Area, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts"
import { AXIS, GRID, useAxisMoney } from "@/components/charts/chart-utils"
import { MoneyInput } from "@/components/kit/money-input"
import { PresetButton } from "@/components/kit/preset-button"
import { Segmented } from "@/components/kit/segmented"
import { Legend } from "@/components/kit/segmented-bar"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { PortfolioTooltip, SERIES } from "@/components/what-if/portfolio-tooltip"
import type { Cents } from "@/domain/types"
import type { PortfolioPoint } from "@/domain/whatif"
import { useMoney } from "@/hooks/use-money"
import { cn } from "@/lib/utils"
import { Figure, horizonTick, SliderField } from "./fields"
import { MilestoneChips } from "./milestone-chips"

export const PORTFOLIO_YEARS = [5, 10, 20, 30] as const
const PRESETS = [
  { label: "Cautious", rate: 0.04 },
  { label: "Balanced", rate: 0.06 },
  { label: "Growth", rate: 0.08 },
] as const
export const INFLATION = 0.025

export interface PortfolioSettings {
  start: Cents
  monthly: Cents
  annualReturn: number
  years: number
  contributionGrowth: number
  todaysMoney: boolean
  /** Also invest the extra monthly savings from the savings what-if. */
  investExtra: boolean
}

/** Compound-growth forecast for an investment portfolio with a likely range. */
export function PortfolioProjection({
  settings,
  onSettings,
  points,
  extra,
}: {
  settings: PortfolioSettings
  onSettings: (s: PortfolioSettings) => void
  points: PortfolioPoint[]
  /** Extra monthly savings from the savings scenario (may be ≤ 0). */
  extra: Cents
}) {
  const money = useMoney()
  const axis = useAxisMoney()
  const set = (patch: Partial<PortfolioSettings>) => onSettings({ ...settings, ...patch })
  const [draggingReturn, setDraggingReturn] = useState(false)
  const end = points[points.length - 1]
  const growth = (end?.balance ?? 0) - (end?.contributed ?? 0)
  const big = (v: number) => money(v, { cents: false, compact: Math.abs(v) >= 1_000_000_00 })
  // Recharts reads a [low, high] tuple as a range area
  const data = points.map((p) => ({ ...p, low: p.range[0], high: p.range[1] }))

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(260px,320px)_1fr]">
      <div className="grid content-start gap-5">
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="pf-start">Invested today</Label>
            <MoneyInput
              id="pf-start"
              value={settings.start}
              onValueChange={(v) => set({ start: v })}
              className="text-left"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pf-monthly">Monthly contribution</Label>
            <MoneyInput
              id="pf-monthly"
              value={settings.monthly}
              onValueChange={(v) => set({ monthly: v })}
              className="text-left"
            />
          </div>
        </div>

        <label
          className={cn(
            "flex items-center justify-between gap-4 rounded-xl border border-hairline bg-muted/30 p-3.5 text-sm",
            extra <= 0 && "opacity-60",
          )}
        >
          <span>
            <span className="font-medium">Invest my extra savings</span>
            <span className="block text-xs text-muted-foreground">
              {extra > 0
                ? `Adds ${money(extra, { cents: false })}/mo from the savings what-if above`
                : "Make a change in the savings what-if first"}
            </span>
          </span>
          <Switch
            checked={settings.investExtra && extra > 0}
            disabled={extra <= 0}
            onCheckedChange={(v) => set({ investExtra: v })}
          />
        </label>

        <div className="grid gap-2">
          <SliderField
            id="pf-return"
            label="Expected annual return"
            max={0.12}
            step={0.0025}
            value={settings.annualReturn}
            onChange={(v) => set({ annualReturn: v })}
            onDraggingChange={setDraggingReturn}
            display={`${(settings.annualReturn * 100).toFixed(2).replace(/\.?0+$/, "")}%`}
          />
          <div className="flex gap-1.5">
            {PRESETS.map((p) => (
              <PresetButton
                key={p.label}
                size="xs"
                // Not while dragging: the slider passes through presets on its way elsewhere.
                selected={!draggingReturn && settings.annualReturn === p.rate}
                onClick={() => set({ annualReturn: p.rate })}
              >
                {p.label} {p.rate * 100}%
              </PresetButton>
            ))}
          </div>
        </div>

        <SliderField
          id="pf-growth"
          label="Raise contributions each year"
          max={0.1}
          step={0.005}
          value={settings.contributionGrowth}
          onChange={(v) => set({ contributionGrowth: v })}
          display={`${(settings.contributionGrowth * 100).toFixed(1).replace(/\.0$/, "")}%`}
        />

        <div className="grid gap-1.5">
          <Label>Time horizon</Label>
          <Segmented
            ariaLabel="Portfolio horizon"
            size="sm"
            stretch
            value={String(settings.years)}
            onChange={(v) => set({ years: Number(v) })}
            options={PORTFOLIO_YEARS.map((y) => ({ value: String(y), label: `${y} yrs` }))}
          />
        </div>

        <label className="flex items-center justify-between gap-4 text-sm">
          <span>
            <span className="font-medium">Show in today's money</span>
            <span className="block text-xs text-muted-foreground">Adjusts for {INFLATION * 100}% yearly inflation</span>
          </span>
          <Switch checked={settings.todaysMoney} onCheckedChange={(v) => set({ todaysMoney: v })} />
        </label>
      </div>

      <div className="grid min-w-0 content-start gap-4">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Figure label={`Expected in ${settings.years} yrs`} value={big(end?.balance ?? 0)} />
          <Figure
            label="Likely range"
            value={
              <span className="text-base">
                {big(end?.range[0] ?? 0)}–{big(end?.range[1] ?? 0)}
              </span>
            }
            sub="return ± 2 points"
          />
          <Figure label="You put in" value={big(end?.contributed ?? 0)} />
          <Figure
            label="Growth earned"
            value={big(growth)}
            sub={end?.balance ? `${Math.round((growth / end.balance) * 100)}% of the balance` : undefined}
          />
        </dl>
        <Legend
          items={[
            { ...SERIES.balance, shape: "line" },
            { ...SERIES.range, shape: "box" },
            { ...SERIES.contributed, shape: "dashed" },
          ]}
        />
        <ChartContainer config={SERIES} className="aspect-auto w-full" style={{ height: 300 }}>
          <ComposedChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
            <defs>
              <linearGradient id="portfolio-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--income)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--income)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="month" {...AXIS} interval="preserveStartEnd" minTickGap={28} tickFormatter={horizonTick} />
            <YAxis {...AXIS} width={68} tickFormatter={axis} />
            <ChartTooltip cursor={{ stroke: "var(--muted-foreground)" }} content={<PortfolioTooltip />} />
            <Area
              dataKey="range"
              stroke="none"
              fill="var(--income)"
              fillOpacity={0.14}
              animationDuration={700}
              activeDot={false}
            />
            <Area
              dataKey="balance"
              stroke="var(--income)"
              strokeWidth={2}
              fill="url(#portfolio-fill)"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
              animationDuration={700}
            />
            <Line
              dataKey="contributed"
              stroke="var(--muted-foreground)"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={false}
              activeDot={false}
              animationDuration={700}
            />
          </ComposedChart>
        </ChartContainer>

        <MilestoneChips points={points} />
      </div>
    </div>
  )
}
