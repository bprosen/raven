import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useMemo } from "react"
import { CashFlowChart } from "@/components/charts/cash-flow-chart"
import { SpendingPaceChart } from "@/components/charts/spending-pace-chart"
import { Money, Percent } from "@/components/kit/animated-number"
import { PageHeader } from "@/components/kit/page-header"
import { ChartPanel, DataTable, Panel } from "@/components/kit/panel"
import { Stagger } from "@/components/kit/reveal"
import { RuleSplitPanel } from "@/components/kit/rule-split"
import { STAT_STRIP, Stat } from "@/components/kit/stat"
import { ComingUp } from "@/components/overview/coming-up"
import { HealthList } from "@/components/overview/health-list"
import { MonthProgress } from "@/components/overview/month-progress"
import { WhereItWent } from "@/components/overview/where-it-went"
import { Button } from "@/components/ui/button"
import { budgetRows, change, monthlySeries, spendingPace, totals, totalsThroughDay } from "@/domain/calc"
import { addMonths, formatMonth, monthOf, monthProgress, today } from "@/domain/dates"
import { useBudgetData } from "@/hooks/use-budget-data"
import { useLocale, useMoney } from "@/hooks/use-money"
import { useBudget } from "@/store/budget-store"

export const Route = createFileRoute("/")({ component: Overview })

function Overview() {
  const data = useBudgetData()
  const month = useBudget((s) => s.month)
  const money = useMoney()
  const locale = useLocale()
  const now = today()

  const series = useMemo(
    () => monthlySeries(data.transactions, data.categories, month, 12),
    [data.transactions, data.categories, month],
  )
  const cur = series[series.length - 1] ?? totals([], [])
  // Mid-month, compare against the same point last month rather than a whole month.
  const isCurrent = monthOf(now) === month
  const day = Number(now.slice(8, 10))
  const prev = isCurrent
    ? totalsThroughDay(data.transactions, data.categories, addMonths(month, -1), day)
    : (series[series.length - 2] ?? totals([], []))
  const vs = isCurrent ? "vs same day last month" : "vs last month"
  const trend = (k: "income" | "spending" | "net" | "savingsRate") => series.slice(-6).map((p) => p[k])

  const pace = useMemo(() => spendingPace(data, month, now), [data, month, now])
  const rows = useMemo(() => budgetRows(data, month, now), [data, month, now])
  const progress = monthProgress(month, now)

  return (
    <Stagger className="grid gap-4 md:gap-5">
      <PageHeader title="Overview" meta={formatMonth(month, locale)}>
        <MonthProgress month={month} progress={progress} />
      </PageHeader>

      <div className={STAT_STRIP}>
        <Stat
          label="Income"
          value={<Money value={cur.income} />}
          delta={change(cur.income, prev.income)}
          deltaLabel={vs}
          trend={trend("income")}
          tone="violet"
        />
        <Stat
          label="Spending"
          value={<Money value={cur.spending} />}
          delta={change(cur.spending, prev.spending)}
          deltaLabel={vs}
          upIsGood={false}
          trend={trend("spending")}
          tone="rose"
        />
        <Stat
          label="Left over"
          value={<Money value={cur.net} />}
          delta={change(cur.net, prev.net)}
          deltaLabel={vs}
          trend={trend("net")}
          hint="after savings transfers"
          tone="sky"
        />
        <Stat
          label="Savings rate"
          value={<Percent value={cur.savingsRate} />}
          delta={prev.income ? cur.savingsRate - prev.savingsRate : null}
          deltaFormat="points"
          deltaLabel={vs}
          trend={trend("savingsRate")}
          tone="emerald"
        />
      </div>

      <div className="grid gap-4 md:gap-5 xl:grid-cols-3">
        <ChartPanel
          className="xl:col-span-2"
          tone="rose"
          title="Spending, day by day"
          description="Cumulative needs and wants against an even spread of this month's budget"
          table={
            <DataTable
              columns={["Day", "This month", "Budget pace", "Last month"]}
              rows={pace.map((p) => [
                p.day,
                p.actual === null ? "—" : money(p.actual),
                money(p.pace),
                p.lastMonth === null ? "—" : money(p.lastMonth),
              ])}
            />
          }
        >
          <SpendingPaceChart data={pace} />
        </ChartPanel>
        <RuleSplitPanel month={month} />
      </div>

      <div className="grid gap-4 md:gap-5 xl:grid-cols-3">
        <WhereItWent className="xl:col-span-2" />
        <Panel
          tone="emerald"
          title="Closest to the limit"
          description="Needs and wants, most used first"
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link to="/budget">
                All <ArrowRight />
              </Link>
            </Button>
          }
        >
          <HealthList rows={rows} progress={progress} />
        </Panel>
      </div>

      <div className="grid gap-4 md:gap-5 xl:grid-cols-3">
        <ChartPanel
          className="xl:col-span-2"
          tone="violet"
          title="Cash flow"
          description="Income and spending each month, with what was left over"
          table={
            <DataTable
              columns={["Month", "Income", "Spending", "Saved", "Left over"]}
              rows={series.map((p) => [
                formatMonth(p.month, locale, "short"),
                money(p.income),
                money(p.spending),
                money(p.savings),
                money(p.net),
              ])}
            />
          }
        >
          <CashFlowChart data={series} />
        </ChartPanel>
        <ComingUp />
      </div>
    </Stagger>
  )
}
