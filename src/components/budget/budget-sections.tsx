import { Link } from "@tanstack/react-router"
import { ListFilter, RotateCcw, RotateCw } from "lucide-react"
import { IconTile } from "@/components/kit/item-icon"
import { MoneyInput } from "@/components/kit/money-input"
import { Panel } from "@/components/kit/panel"
import { Meter, ShareBar, StatusLabel } from "@/components/kit/progress"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { type BudgetRow, budgetFor, inMonth, sum } from "@/domain/calc"
import type { BudgetGroup, Category, Cents } from "@/domain/types"
import { useBudgetData } from "@/hooks/use-budget-data"
import { useMoney } from "@/hooks/use-money"
import { cssVars } from "@/lib/css"
import { GROUP_COLOR, GROUP_HINT, GROUP_LABEL } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { useBudget } from "@/store/budget-store"

/** This month's amount, editable inline. Differs from the default = an override you can reset. */
export function BudgetCell({ category, value }: { category: Category; value: Cents }) {
  const month = useBudget((s) => s.month)
  const setBudget = useBudget((s) => s.setBudget)
  const overridden = value !== category.defaultBudget
  return (
    <div className="flex items-center justify-end gap-1">
      {overridden && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Reset ${category.name} to the default budget`}
              onClick={() => setBudget(month, category.id, null)}
            >
              <RotateCcw />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Changed for this month · reset to default</TooltipContent>
        </Tooltip>
      )}
      <MoneyInput
        commitOnBlur
        aria-label={`${category.name} budget this month`}
        className={cn("h-9 w-28 rounded-lg", overridden && "border-(--primary)/50 bg-(--primary)/8")}
        value={value}
        onValueChange={(v) => v !== value && setBudget(month, category.id, v === category.defaultBudget ? null : v)}
      />
    </div>
  )
}

export function ViewTransactions({ category }: { category: Category }) {
  return (
    <Button variant="ghost" size="icon-sm" asChild>
      <Link
        to="/transactions"
        search={{ category: category.id, scope: "all" }}
        aria-label={`View ${category.name} transactions`}
      >
        <ListFilter />
      </Link>
    </Button>
  )
}

export function SectionTitle({
  color,
  label,
  total,
  spent,
}: {
  color: string
  label: string
  total: number
  spent: number
}) {
  const money = useMoney()
  return (
    <span className="flex items-center gap-2.5">
      <span className="size-3 rounded-full" style={{ background: color }} aria-hidden />
      {label}
      <span className="num text-xs font-normal text-muted-foreground">
        {money(spent, { cents: false })} of {money(total, { cents: false })}
      </span>
    </span>
  )
}

export function GroupSection({
  group,
  rows,
  averages,
  progress,
}: {
  group: BudgetGroup
  rows: BudgetRow[]
  averages: Map<string, number>
  progress: number
}) {
  const money = useMoney()
  const budget = sum(rows.map((r) => r.budget))
  const spent = sum(rows.map((r) => r.spent))
  return (
    <Panel
      flush
      style={cssVars({ "--tone": GROUP_COLOR[group] })}
      title={<SectionTitle color={GROUP_COLOR[group]} label={GROUP_LABEL[group]} total={budget} spent={spent} />}
      description={GROUP_HINT[group]}
    >
      <div className="hidden grid-cols-[minmax(0,1.4fr)_8rem_6.5rem_6.5rem_minmax(0,1.2fr)_5rem_2.5rem] gap-4 border-y border-hairline px-5 py-2 text-[0.7rem] font-medium tracking-wide text-faint uppercase md:grid">
        <span>Category</span>
        <span className="text-right">Budget</span>
        <span className="text-right">Spent</span>
        <span className="text-right">Left</span>
        <span>Progress</span>
        <span className="text-right">3-mo avg</span>
        <span />
      </div>
      <ul>
        {rows.map((r, i) => (
          <li
            key={r.category.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-hairline px-5 py-3 transition-colors last:border-b-0 hover:bg-muted/30 md:grid-cols-[minmax(0,1.4fr)_8rem_6.5rem_6.5rem_minmax(0,1.2fr)_5rem_2.5rem]"
          >
            <span className="flex min-w-0 items-center gap-3 font-medium">
              <IconTile icon={r.category.icon} color={GROUP_COLOR[group]} />
              <span className="grid min-w-0">
                <span className="truncate text-sm">{r.category.name}</span>
                {r.category.rolloverFrom && <CarryNote carry={r.carry} />}
              </span>
            </span>
            <BudgetCell category={r.category} value={r.budget} />
            <span className="num hidden text-right text-sm md:block">{money(r.spent)}</span>
            <span
              className="num hidden text-right text-sm md:block"
              style={{ color: r.remaining < 0 ? "var(--bad)" : undefined }}
            >
              {money(r.remaining)}
            </span>
            <div className="col-span-2 grid gap-1.5 md:col-span-1">
              <Meter
                ratio={r.ratio}
                status={r.status}
                pace={group === "savings" ? undefined : progress}
                delay={0.2 + i * 0.04}
              />
              <div className="flex items-center justify-between gap-2">
                <StatusLabel status={r.status} />
                <span className="num text-xs text-muted-foreground md:hidden">
                  {money(r.spent, { cents: false })} · {money(r.remaining, { cents: false })} left
                </span>
              </div>
            </div>
            <span className="num hidden text-right text-sm text-faint md:block">
              {money(averages.get(r.category.id) ?? 0, { cents: false })}
            </span>
            <span className="hidden md:block">
              <ViewTransactions category={r.category} />
            </span>
          </li>
        ))}
        {rows.length === 0 && <li className="px-5 py-6 text-sm text-muted-foreground">No categories in this group.</li>}
      </ul>
    </Panel>
  )
}

export function IncomeSection() {
  const data = useBudgetData()
  const month = useBudget((s) => s.month)
  const money = useMoney()
  const txs = inMonth(data.transactions, month)
  const income = data.categories.filter((c) => c.type === "income" && !c.archived)
  const expected = sum(income.map((c) => budgetFor(data, c, month)))
  const received = sum(txs.filter((t) => t.type === "income").map((t) => t.amount))
  return (
    <Panel
      flush
      tone="violet"
      title={<SectionTitle color="var(--income)" label="Income" total={expected} spent={received} />}
      description="Expected income for this month."
    >
      <ul className="border-t border-hairline">
        {income.map((c) => {
          const exp = budgetFor(data, c, month)
          const got = sum(txs.filter((t) => t.categoryId === c.id && t.type === "income").map((t) => t.amount))
          const diff = got - exp
          return (
            <li
              key={c.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-hairline px-5 py-3 last:border-b-0 md:grid-cols-[minmax(0,1.4fr)_8rem_6.5rem_6.5rem_minmax(0,1.2fr)_5rem_2.5rem]"
            >
              <span className="flex min-w-0 items-center gap-3 text-sm font-medium">
                <IconTile icon={c.icon} color="var(--income)" />
                <span className="truncate">{c.name}</span>
              </span>
              <BudgetCell category={c} value={exp} />
              <span className="num hidden text-right text-sm md:block">{money(got)}</span>
              <span
                className="num hidden text-right text-sm md:block"
                style={{ color: diff >= 0 ? "var(--good)" : "var(--muted-foreground)" }}
              >
                {money(diff, { signed: true })}
              </span>
              <div className="col-span-2 md:col-span-1">
                <ShareBar share={exp ? got / exp : 0} color="var(--income)" />
              </div>
              <span className="hidden md:block" />
              <span className="hidden md:block">
                <ViewTransactions category={c} />
              </span>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

/** Shows what carried in from earlier months for a category with carry-over. */
function CarryNote({ carry }: { carry: Cents }) {
  const money = useMoney()
  return (
    <span className="num truncate text-xs font-normal text-muted-foreground">
      <RotateCw className="mr-1 inline size-3 align-[-2px]" aria-hidden />
      {carry === 0 ? "Carries over" : `${carry > 0 ? "+" : "−"}${money(Math.abs(carry), { cents: false })} carried in`}
    </span>
  )
}
