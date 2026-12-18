import { createFileRoute } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { motion } from "motion/react"
import { useMemo, useState } from "react"
import { GrowthChart } from "@/components/charts/growth-chart"
import { ContributeDialog } from "@/components/dialogs/contribute-dialog"
import { GoalDialog } from "@/components/dialogs/goal-dialog"
import { ArchivedGoals } from "@/components/goals/archived-goals"
import { CoveragePanel } from "@/components/goals/coverage-panel"
import { EmptyGoals } from "@/components/goals/empty-goals"
import { GoalCard } from "@/components/goals/goal-card"
import { Money } from "@/components/kit/animated-number"
import { PageHeader } from "@/components/kit/page-header"
import { ChartPanel, DataTable } from "@/components/kit/panel"
import { Stagger } from "@/components/kit/reveal"
import { STAT_STRIP, Stat } from "@/components/kit/stat"
import { Button } from "@/components/ui/button"
import { sum } from "@/domain/calc"
import { currentMonth, formatMonth, today } from "@/domain/dates"
import { emergencyCoverage, goalProgress, savedHistory } from "@/domain/goals"
import { formatPercent } from "@/domain/money"
import type { Goal } from "@/domain/types"
import { useLocale, useMoney } from "@/hooks/use-money"
import { rise } from "@/lib/motion"
import { useBudget } from "@/store/budget-store"

export const Route = createFileRoute("/goals")({ component: GoalsPage })

function GoalsPage() {
  const goals = useBudget((s) => s.goals)
  const transactions = useBudget((s) => s.transactions)
  const categories = useBudget((s) => s.categories)
  const money = useMoney()
  const locale = useLocale()
  const now = today()

  const [editing, setEditing] = useState<Goal | undefined>()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [contributing, setContributing] = useState<string | null>(null)

  const active = useMemo(() => goals.filter((g) => !g.archived), [goals])
  const archived = goals.filter((g) => g.archived)
  const progress = useMemo(() => active.map((g) => goalProgress(g, transactions, now)), [active, transactions, now])
  const coverage = useMemo(
    () => emergencyCoverage(goals, transactions, categories, now),
    [goals, transactions, categories, now],
  )
  const history = useMemo(
    () =>
      savedHistory(active, transactions, currentMonth(), 12).map((p) => ({
        month: String(p.month),
        total: sum(active.map((g) => Number(p[g.id] ?? 0))),
      })),
    [active, transactions],
  )

  const totalSaved = sum(progress.map((p) => p.saved))
  const totalTarget = sum(progress.map((p) => p.goal.target))
  const thisMonth = sum(progress.map((p) => p.thisMonth))
  const needed = sum(progress.map((p) => (p.status === "done" ? 0 : (p.needed ?? 0))))
  const dated = progress.filter((p) => p.goal.targetDate && p.status !== "done")
  const onTrack = dated.filter((p) => p.status === "on-track").length
  const done = progress.filter((p) => p.status === "done").length
  const contributingProgress = progress.find((p) => p.goal.id === contributing) ?? null

  const openNew = () => {
    setEditing(undefined)
    setDialogOpen(true)
  }

  return (
    <Stagger className="grid gap-4 md:gap-5">
      <PageHeader title="Goals" description="Savings targets, sinking funds and debt payoff.">
        <Button variant="default" onClick={openNew}>
          <Plus /> New goal
        </Button>
      </PageHeader>

      {active.length === 0 ? (
        <EmptyGoals onCreate={openNew} />
      ) : (
        <>
          <div className={STAT_STRIP}>
            <Stat
              label="Saved across goals"
              value={<Money value={totalSaved} />}
              hint={`${formatPercent(totalTarget ? totalSaved / totalTarget : 0)} of ${money(totalTarget, { cents: false })}`}
              trend={history.map((h) => h.total)}
              tone="emerald"
            />
            <Stat
              label="Added this month"
              value={<Money value={thisMonth} />}
              hint="via linked savings categories"
              tone="sky"
            />
            <Stat
              label="Needed / month"
              value={<Money value={needed} />}
              hint={dated.length ? "to hit every deadline" : "no deadlines set"}
              tone="amber"
            />
            <Stat
              label="On track"
              value={dated.length ? `${onTrack} of ${dated.length}` : "—"}
              hint={`${done} goal${done === 1 ? "" : "s"} reached`}
              tone="rose"
            />
          </div>

          <div className="grid gap-4 md:gap-5 lg:grid-cols-5">
            <CoveragePanel
              coverage={coverage}
              hasEmergency={active.some((g) => g.emergency)}
              className="lg:col-span-2"
            />
            <ChartPanel
              className="lg:col-span-3"
              tone="emerald"
              title="Savings growth"
              description="Total saved across active goals at each month end"
              table={
                <DataTable
                  columns={["Month", "Saved"]}
                  rows={history.map((h) => [formatMonth(h.month, locale), money(h.total, { cents: false })])}
                />
              }
            >
              <GrowthChart data={history} />
            </ChartPanel>
          </div>

          <div className="grid gap-4 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
            {progress.map((p) => (
              <GoalCard
                key={p.goal.id}
                progress={p}
                onContribute={() => setContributing(p.goal.id)}
                onEdit={() => {
                  setEditing(p.goal)
                  setDialogOpen(true)
                }}
              />
            ))}
            <motion.button
              variants={rise}
              type="button"
              onClick={openNew}
              className="grid min-h-56 place-items-center rounded-xl border border-dashed border-border text-sm text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
            >
              <span className="flex items-center gap-2 font-medium">
                <Plus className="size-4" /> Add goal
              </span>
            </motion.button>
          </div>
        </>
      )}

      {archived.length > 0 && <ArchivedGoals goals={archived} />}

      <GoalDialog open={dialogOpen} onOpenChange={setDialogOpen} goal={editing} />
      <ContributeDialog progress={contributingProgress} onOpenChange={(o) => !o && setContributing(null)} />
    </Stagger>
  )
}
