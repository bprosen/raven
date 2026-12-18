import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Info } from "lucide-react"
import { useMemo, useState } from "react"
import { Money } from "@/components/kit/animated-number"
import { PageHeader } from "@/components/kit/page-header"
import { ChartPanel, DataTable } from "@/components/kit/panel"
import { Stagger } from "@/components/kit/reveal"
import { Segmented } from "@/components/kit/segmented"
import { STAT_STRIP, Stat } from "@/components/kit/stat"
import { horizonTick, yearsLabel } from "@/components/what-if/fields"
import { INFLATION, PortfolioProjection, type PortfolioSettings } from "@/components/what-if/portfolio-projection"
import { SavingsScenario, type SavingsSettings } from "@/components/what-if/savings-scenario"
import { sum } from "@/domain/calc"
import { addMonths, monthDiff, monthRange } from "@/domain/dates"
import { goalSaved } from "@/domain/goals"
import { baselineFrom, investingHistory, projectPortfolio, type Scenario, simulate, surplus } from "@/domain/whatif"
import { useBudgetData } from "@/hooks/use-budget-data"
import { useMoney } from "@/hooks/use-money"
import { useBudget } from "@/store/budget-store"

const RANGES = [3, 6, 12] as const
type Range = (typeof RANGES)[number]
const toRange = (v: unknown): Range | undefined => RANGES.find((r) => r === Number(v))

export const Route = createFileRoute("/what-if")({
  validateSearch: (s: Record<string, unknown>): { range?: Range } => {
    const range = toRange(s.range)
    return { range: range === 6 ? undefined : range }
  },
  component: WhatIfPage,
})

function WhatIfPage() {
  const data = useBudgetData()
  const month = useBudget((s) => s.month)
  const money = useMoney()
  const navigate = useNavigate({ from: Route.fullPath })
  const range = Route.useSearch().range ?? 6

  // Average only complete months that have data, so a young budget isn't diluted
  const firstMonth = useMemo(
    () => data.transactions.reduce<string | null>((min, t) => (!min || t.date < min ? t.date : min), null)?.slice(0, 7),
    [data.transactions],
  )
  const span = Math.max(1, Math.min(range, firstMonth ? monthDiff(firstMonth, month) : range))
  const history = useMemo(() => monthRange(addMonths(month, -1), span), [month, span])
  const baseline = useMemo(
    () => baselineFrom(data.transactions, data.categories, history),
    [data.transactions, data.categories, history],
  )
  const investing = useMemo(
    () => investingHistory(data.transactions, data.categories, history),
    [data.transactions, data.categories, history],
  )

  const [scenario, setScenario] = useState<Scenario>({ cutNeeds: 0, cutWants: 0.15, extraIncome: 0 })
  const [savings, setSavings] = useState<SavingsSettings>(() => ({
    start: sum(data.goals.filter((g) => !g.archived).map((g) => goalSaved(g, data.transactions))),
    apy: 0,
    horizon: 24,
  }))
  const [portfolio, setPortfolio] = useState<PortfolioSettings>(() => ({
    start: investing.total,
    monthly: investing.monthly,
    annualReturn: 0.06,
    years: 20,
    contributionGrowth: 0.02,
    todaysMoney: false,
    investExtra: false,
  }))

  const extra = surplus(baseline, scenario) - surplus(baseline)
  const savingsPoints = useMemo(
    () => simulate(baseline, scenario, savings.horizon, { start: savings.start, apy: savings.apy }),
    [baseline, scenario, savings],
  )
  const monthlyInvest = portfolio.monthly + (portfolio.investExtra && extra > 0 ? extra : 0)
  const portfolioPoints = useMemo(
    () =>
      projectPortfolio({
        start: portfolio.start,
        monthly: monthlyInvest,
        annualReturn: portfolio.annualReturn,
        years: portfolio.years,
        contributionGrowth: portfolio.contributionGrowth,
        inflation: portfolio.todaysMoney ? INFLATION : 0,
      }),
    [portfolio, monthlyInvest],
  )
  const savingsEnd = savingsPoints[savingsPoints.length - 1]
  const portfolioEnd = portfolioPoints[portfolioPoints.length - 1]
  const big = (v: number) => money(v, { cents: false, compact: Math.abs(v) >= 1_000_000_00 })
  const yearly = portfolioPoints.filter((p) => p.month % 12 === 0)

  return (
    <Stagger className="grid gap-4 md:gap-5">
      <PageHeader title="What if" description="Model spending changes and investment growth from your recent averages.">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Average over the last</span>
          <Segmented
            ariaLabel="History range"
            size="sm"
            value={String(range)}
            onChange={(v) => {
              const r = toRange(v)
              navigate({ search: { range: r === 6 ? undefined : r } })
            }}
            options={RANGES.map((r) => ({ value: String(r), label: `${r} mo` }))}
          />
        </div>
      </PageHeader>
      {span < range && (
        <p className="-mt-2 text-xs text-muted-foreground">
          Only {span} month{span === 1 ? "" : "s"} of history so far
        </p>
      )}

      <div className={STAT_STRIP}>
        <Stat
          label="Left over each month"
          value={<Money value={surplus(baseline)} />}
          hint="income minus needs and wants today"
          tone="sky"
        />
        <Stat
          label="With your changes"
          value={<Money value={surplus(baseline, scenario)} />}
          hint={extra === 0 ? "no changes yet" : `${money(extra, { cents: false, signed: true })} a month`}
          tone="emerald"
        />
        <Stat
          label={`Savings in ${yearsLabel(savings.horizon)}`}
          value={
            <Money value={savingsEnd?.scenario ?? 0} compact={Math.abs(savingsEnd?.scenario ?? 0) >= 1_000_000_00} />
          }
          hint={`vs ${big(savingsEnd?.baseline ?? 0)} as you are`}
          tone="teal"
        />
        <Stat
          label={`Portfolio in ${portfolio.years} yrs`}
          value={
            <Money value={portfolioEnd?.balance ?? 0} compact={Math.abs(portfolioEnd?.balance ?? 0) >= 1_000_000_00} />
          }
          hint={`${money(monthlyInvest, { cents: false })}/mo at ${(portfolio.annualReturn * 100).toFixed(1).replace(/\.0$/, "")}%${portfolio.todaysMoney ? " · today's money" : ""}`}
          tone="violet"
        />
      </div>

      <ChartPanel
        className=""
        title="Savings what-if"
        description="Cut spending or earn more, and watch your savings balance grow"
        tone="emerald"
        table={
          <DataTable
            columns={["Month", "As you are", "With changes", "Difference"]}
            rows={savingsPoints
              .filter((p) => p.month % (savings.horizon > 24 ? 12 : 3) === 0)
              .map((p) => [
                horizonTick(p.month),
                money(p.baseline, { cents: false }),
                money(p.scenario, { cents: false }),
                money(p.scenario - p.baseline, { cents: false, signed: true }),
              ])}
          />
        }
      >
        <SavingsScenario
          baseline={baseline}
          months={span}
          scenario={scenario}
          onScenario={setScenario}
          settings={savings}
          onSettings={setSavings}
          points={savingsPoints}
        />
      </ChartPanel>

      <ChartPanel
        className=""
        title="Investment portfolio forecast"
        description="Compound growth on what you've invested plus what you keep adding"
        tone="violet"
        table={
          <DataTable
            columns={["Year", "Put in", "Expected", "Low", "High"]}
            rows={yearly.map((p) => [
              p.month === 0 ? "Today" : p.month / 12,
              money(p.contributed, { cents: false }),
              money(p.balance, { cents: false }),
              money(p.range[0], { cents: false }),
              money(p.range[1], { cents: false }),
            ])}
          />
        }
      >
        <PortfolioProjection settings={portfolio} onSettings={setPortfolio} points={portfolioPoints} extra={extra} />
      </ChartPanel>

      <p className="flex max-w-4xl items-start gap-2 text-xs leading-relaxed text-faint">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        These are illustrations, not promises. Returns compound monthly at a steady rate; real markets move up and down,
        and the likely range only covers the expected return give or take 2 points a year. Taxes and fees aren't
        included. Investing starts from what you've moved into investing categories (
        {money(investing.total, { cents: false })} so far).
      </p>
    </Stagger>
  )
}
