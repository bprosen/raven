import { Area, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts"
import { AXIS, GRID, useAxisMoney } from "@/components/charts/chart-utils"
import { MoneyTooltip } from "@/components/charts/money-tooltip"
import { MoneyInput } from "@/components/kit/money-input"
import { Segmented } from "@/components/kit/segmented"
import { Legend } from "@/components/kit/segmented-bar"
import { Button } from "@/components/ui/button"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { Label } from "@/components/ui/label"
import type { Cents } from "@/domain/types"
import { type Baseline, NO_CHANGE, type Scenario, type SimPoint, surplus } from "@/domain/whatif"
import { useMoney } from "@/hooks/use-money"
import { Figure, horizonTick, SliderField, yearsLabel } from "./fields"

const SERIES = {
  baseline: { label: "As you are", color: "var(--muted-foreground)" },
  scenario: { label: "With changes", color: "var(--savings)" },
}

export const SAVINGS_HORIZONS = [12, 24, 60, 120] as const

export interface SavingsSettings {
  start: Cents
  apy: number
  horizon: number
}

/** Spending cuts and extra income, projected as a savings balance over time. */
export function SavingsScenario({
  baseline,
  months,
  scenario,
  onScenario,
  settings,
  onSettings,
  points,
}: {
  baseline: Baseline
  months: number
  scenario: Scenario
  onScenario: (s: Scenario) => void
  settings: SavingsSettings
  onSettings: (s: SavingsSettings) => void
  points: SimPoint[]
}) {
  const money = useMoney()
  const axis = useAxisMoney()
  const base = surplus(baseline)
  const next = surplus(baseline, scenario)
  const rate = (s: number, income: number) => (income > 0 ? s / income : 0)
  const end = points[points.length - 1]
  const set = (patch: Partial<Scenario>) => onScenario({ ...scenario, ...patch })

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(260px,320px)_1fr]">
      <div className="grid content-start gap-5">
        <p className="rounded-xl border border-hairline bg-muted/40 p-3.5 text-xs leading-relaxed text-muted-foreground">
          Your average over the last {months} months: {money(baseline.income, { cents: false })} in,{" "}
          {money(baseline.needs, { cents: false })} on needs, {money(baseline.wants, { cents: false })} on wants.
        </p>
        <SliderField
          id="cut-wants"
          label="Cut wants by"
          max={0.5}
          value={scenario.cutWants}
          onChange={(v) => set({ cutWants: v })}
          display={`${Math.round(scenario.cutWants * 100)}%`}
          detail={`${money(Math.round(baseline.wants * scenario.cutWants), { cents: false })}/mo`}
        />
        <SliderField
          id="cut-needs"
          label="Cut needs by"
          max={0.3}
          value={scenario.cutNeeds}
          onChange={(v) => set({ cutNeeds: v })}
          display={`${Math.round(scenario.cutNeeds * 100)}%`}
          detail={`${money(Math.round(baseline.needs * scenario.cutNeeds), { cents: false })}/mo`}
        />
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="extra-income">Extra income / mo</Label>
            <MoneyInput
              id="extra-income"
              value={scenario.extraIncome}
              onValueChange={(v) => set({ extraIncome: v })}
              className="text-left"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="savings-start">Starting savings</Label>
            <MoneyInput
              id="savings-start"
              value={settings.start}
              onValueChange={(v) => onSettings({ ...settings, start: v })}
              className="text-left"
            />
          </div>
        </div>
        <SliderField
          id="savings-apy"
          label="Interest on savings (APY)"
          max={0.06}
          step={0.0025}
          value={settings.apy}
          onChange={(v) => onSettings({ ...settings, apy: v })}
          display={`${(settings.apy * 100).toFixed(2)}%`}
        />
        <div className="flex items-center justify-between gap-2">
          <Segmented
            ariaLabel="Savings horizon"
            size="sm"
            value={String(settings.horizon)}
            onChange={(v) => onSettings({ ...settings, horizon: Number(v) })}
            options={SAVINGS_HORIZONS.map((h) => ({ value: String(h), label: yearsLabel(h) }))}
          />
          <Button variant="ghost" size="sm" onClick={() => onScenario(NO_CHANGE)}>
            Reset
          </Button>
        </div>
      </div>

      <div className="grid min-w-0 content-start gap-4">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Figure
            label="Saved per month"
            value={money(next, { cents: false })}
            sub={`was ${money(base, { cents: false })}`}
          />
          <Figure
            label="Savings rate"
            value={`${Math.round(rate(next, baseline.income + scenario.extraIncome) * 100)}%`}
            sub={`was ${Math.round(rate(base, baseline.income) * 100)}%`}
          />
          <Figure
            label={`Balance in ${yearsLabel(settings.horizon)}`}
            value={money(end?.scenario ?? 0, { cents: false, compact: Math.abs(end?.scenario ?? 0) >= 1_000_000_00 })}
          />
          <Figure
            label="Extra vs as you are"
            value={money((end?.scenario ?? 0) - (end?.baseline ?? 0), { cents: false, signed: true })}
          />
        </dl>
        <Legend
          items={[
            { ...SERIES.baseline, shape: "line" },
            { ...SERIES.scenario, shape: "line" },
          ]}
        />
        <ChartContainer config={SERIES} className="aspect-auto w-full" style={{ height: 280 }}>
          <ComposedChart data={points} margin={{ left: 4, right: 12, top: 8 }}>
            <defs>
              <linearGradient id="whatif-savings-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--savings)" stopOpacity={0.24} />
                <stop offset="100%" stopColor="var(--savings)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="month" {...AXIS} interval="preserveStartEnd" minTickGap={28} tickFormatter={horizonTick} />
            <YAxis {...AXIS} width={64} tickFormatter={axis} />
            <ChartTooltip
              cursor={{ stroke: "var(--muted-foreground)" }}
              content={
                <MoneyTooltip series={SERIES} labelFormatter={(m) => (Number(m) === 0 ? "Today" : `Month ${m}`)} />
              }
            />
            <Line
              dataKey="baseline"
              stroke="var(--muted-foreground)"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
              animationDuration={700}
            />
            <Area
              dataKey="scenario"
              stroke="var(--savings)"
              strokeWidth={2.5}
              fill="url(#whatif-savings-fill)"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
              animationDuration={700}
            />
          </ComposedChart>
        </ChartContainer>
      </div>
    </div>
  )
}
