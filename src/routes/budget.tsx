import { createFileRoute } from "@tanstack/react-router"
import { useMemo } from "react"
import { GroupSection, IncomeSection } from "@/components/budget/budget-sections"
import { BudgetVsActualChart } from "@/components/charts/budget-vs-actual-chart"
import { Money } from "@/components/kit/animated-number"
import { PageHeader } from "@/components/kit/page-header"
import { ChartPanel, DataTable, Panel } from "@/components/kit/panel"
import { ShareBar } from "@/components/kit/progress"
import { Stagger } from "@/components/kit/reveal"
import { Legend, SegmentedBar } from "@/components/kit/segmented-bar"
import { averageByCategory, budgetRows, zeroBased } from "@/domain/calc"
import { formatMonth, monthProgress, today } from "@/domain/dates"
import { BUDGET_GROUPS } from "@/domain/types"
import { useBudgetData } from "@/hooks/use-budget-data"
import { useLocale, useMoney } from "@/hooks/use-money"
import { GROUP_COLOR, GROUP_HINT, GROUP_LABEL } from "@/lib/labels"
import { useBudget } from "@/store/budget-store"

export const Route = createFileRoute("/budget")({ component: BudgetPage })

const UNASSIGNED = "color-mix(in oklab, var(--muted-foreground) 25%, transparent)"

function BudgetPage() {
  const data = useBudgetData()
  const month = useBudget((s) => s.month)
  const money = useMoney()
  const locale = useLocale()
  const now = today()

  const rows = useMemo(() => budgetRows(data, month, now), [data, month, now])
  const zb = useMemo(() => zeroBased(data, month), [data, month])
  const averages = useMemo(() => averageByCategory(data.transactions, month, 3), [data.transactions, month])
  const progress = monthProgress(month, now)
  const { rule } = data.settings
  const base = Math.max(zb.expectedIncome, zb.actualIncome)

  const chartData = rows
    .filter((r) => r.category.group !== "savings" && (r.budget > 0 || r.spent > 0))
    .sort((a, b) => b.budget - a.budget)
    .map((r) => ({ name: r.category.name, budget: r.budget, spent: r.spent }))

  return (
    <Stagger className="grid gap-4 md:gap-5">
      <PageHeader
        title="Budget"
        meta={formatMonth(month, locale)}
        description="Assign every dollar of expected income. Edit an amount to change it for this month only."
      />

      <div className="grid gap-4 md:gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2" tone="emerald">
          <div className="grid gap-5 pt-5">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
              <div>
                <div className="eyebrow">{zb.toAssign >= 0 ? "Left to assign" : "Over-assigned by"}</div>
                <div className="display mt-1 text-[2rem]">
                  <Money value={Math.abs(zb.toAssign)} className={zb.toAssign < 0 ? "text-(--bad)" : ""} />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {zb.toAssign === 0
                    ? "All income is assigned."
                    : zb.toAssign > 0
                      ? "Assign the rest to a category below, or to savings."
                      : "You've planned more than you expect to earn."}
                </p>
              </div>
              <dl className="grid grid-cols-3 gap-x-8 gap-y-1">
                {[
                  { label: "Expected", value: zb.expectedIncome },
                  { label: "Received", value: zb.actualIncome },
                  { label: "Assigned", value: zb.budgeted },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <dt className="eyebrow">{label}</dt>
                    <dd className="display mt-0.5 text-base">
                      <Money value={value} />
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="grid gap-3">
              <SegmentedBar
                height={28}
                ariaLabel="Income assigned by bucket"
                segments={[
                  ...BUDGET_GROUPS.map((g) => ({
                    key: g,
                    label: GROUP_LABEL[g],
                    value: zb.byGroup[g],
                    color: GROUP_COLOR[g],
                    text: `${GROUP_LABEL[g]} ${base ? Math.round((zb.byGroup[g] / base) * 100) : 0}%`,
                    detail: money(zb.byGroup[g], { cents: false }),
                  })),
                  {
                    key: "free",
                    label: "Unassigned",
                    value: Math.max(0, zb.toAssign),
                    color: UNASSIGNED,
                    darkInk: true,
                    detail: money(Math.max(0, zb.toAssign), { cents: false }),
                  },
                ]}
              />
              <Legend
                items={[
                  ...BUDGET_GROUPS.map((g) => ({ label: GROUP_LABEL[g], color: GROUP_COLOR[g] })),
                  { label: "Unassigned", color: UNASSIGNED },
                ]}
              />
            </div>
          </div>
        </Panel>

        <Panel
          title={`Plan vs ${rule.needs}/${rule.wants}/${rule.savings}`}
          description="Budget as a share of expected income"
        >
          <ul className="grid gap-5">
            {BUDGET_GROUPS.map((g, i) => {
              const share = base ? zb.byGroup[g] / base : 0
              const target = rule[g] / 100
              const off = g === "savings" ? share < target - 0.02 : share > target + 0.02
              return (
                <li key={g} className="grid gap-2">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{ background: GROUP_COLOR[g] }} aria-hidden />
                      {GROUP_LABEL[g]}
                    </span>
                    <span className="num">
                      <span className="font-semibold">{Math.round(share * 100)}%</span>{" "}
                      <span className="text-faint">of {rule[g]}%</span>
                    </span>
                  </div>
                  <ShareBar share={share} target={target} color={GROUP_COLOR[g]} delay={0.3 + i * 0.1} />
                  <p className="text-xs" style={{ color: off ? "var(--bad)" : "var(--muted-foreground)" }}>
                    {off
                      ? g === "savings"
                        ? `Short by ${money(Math.round(target * base - zb.byGroup[g]), { cents: false })}`
                        : `${money(Math.round(zb.byGroup[g] - target * base), { cents: false })} above target`
                      : GROUP_HINT[g]}
                  </p>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>

      <IncomeSection />

      {BUDGET_GROUPS.map((g) => (
        <GroupSection
          key={g}
          group={g}
          rows={rows.filter((r) => r.category.group === g)}
          averages={averages}
          progress={progress}
        />
      ))}

      <ChartPanel
        title="Budget vs actual"
        description="Needs and wants this month"
        tone="rose"
        table={
          <DataTable
            columns={["Category", "Budget", "Spent", "Remaining"]}
            rows={chartData.map((d) => [d.name, money(d.budget), money(d.spent), money(d.budget - d.spent)])}
          />
        }
      >
        <BudgetVsActualChart data={chartData} />
      </ChartPanel>
    </Stagger>
  )
}
