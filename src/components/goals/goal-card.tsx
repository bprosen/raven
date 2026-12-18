import {
  Archive,
  CalendarClock,
  CircleCheckBig,
  HandCoins,
  Link2,
  MoreHorizontal,
  Pencil,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react"
import { motion } from "motion/react"
import { useEffect, useRef } from "react"
import { toast } from "sonner"
import { Money } from "@/components/kit/animated-number"
import { IconTile } from "@/components/kit/item-icon"
import { Ring } from "@/components/kit/progress"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatMonth, parseISODate } from "@/domain/dates"
import type { GoalProgress, GoalStatus } from "@/domain/goals"
import { useLocale, useMoney } from "@/hooks/use-money"
import { rise } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { useBudget } from "@/store/budget-store"

export const STATUS: Record<GoalStatus, { label: string; color: string; icon: typeof Target }> = {
  done: { label: "Reached", color: "var(--good)", icon: CircleCheckBig },
  "on-track": { label: "On track", color: "var(--good)", icon: TrendingUp },
  behind: { label: "Behind", color: "var(--warn)", icon: CalendarClock },
  overdue: { label: "Past due", color: "var(--bad)", icon: CalendarClock },
  open: { label: "No deadline", color: "var(--muted-foreground)", icon: Target },
}

export function GoalCard({
  progress: p,
  onContribute,
  onEdit,
}: {
  progress: GoalProgress
  onContribute: () => void
  onEdit: () => void
}) {
  const money = useMoney()
  const locale = useLocale()
  const categories = useBudget((s) => s.categories)
  const update = useBudget((s) => s.updateGoal)
  const remove = useBudget((s) => s.deleteGoal)
  const restore = useBudget((s) => s.restoreGoal)
  const { goal } = p
  const status = STATUS[p.status]
  const category = categories.find((c) => c.id === goal.categoryId)
  const deadline = goal.targetDate
    ? parseISODate(goal.targetDate).toLocaleDateString(locale, { month: "long", year: "numeric" })
    : null

  // Mention it once when a goal is reached during this session.
  const wasDone = useRef(p.status === "done")
  useEffect(() => {
    if (p.status === "done" && !wasDone.current) toast.success(`${goal.name} reached its target`)
    wasDone.current = p.status === "done"
  }, [p.status, goal.name])

  return (
    <motion.article
      variants={rise}
      className={cn("surface relative flex flex-col overflow-hidden rounded-xl", `tone-${goal.color}`)}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-24"
        style={{
          background: "linear-gradient(180deg, color-mix(in oklab, var(--tone) 12%, transparent), transparent)",
        }}
      />
      <header className="relative flex items-start gap-3 p-5 pb-2">
        <IconTile icon={goal.icon} color="var(--tone)" className="size-10" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{goal.name}</h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {deadline ? `By ${deadline}` : "No deadline"}
            {goal.emergency && " · Emergency fund"}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`${goal.name} options`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onEdit}>
              <Pencil /> Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                update(goal.id, { archived: true })
                toast(`${goal.name} archived`, {
                  action: { label: "Undo", onClick: () => update(goal.id, { archived: undefined }) },
                })
              }}
            >
              <Archive /> Archive
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => {
                const removed = remove(goal.id)
                toast(`${goal.name} deleted`, {
                  action: removed ? { label: "Undo", onClick: () => restore(removed) } : undefined,
                })
              }}
            >
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="relative flex items-center gap-5 px-5 py-3">
        <Ring ratio={p.ratio} label={`${goal.name} progress`} size={64} stroke={6}>
          <span className="num text-sm font-semibold">{Math.floor(Math.min(1, p.ratio) * 100)}%</span>
        </Ring>
        <div className="min-w-0">
          <div className="display text-2xl">
            <Money value={p.saved} />
          </div>
          <div className="num mt-1 text-sm text-muted-foreground">of {money(goal.target, { cents: false })}</div>
          <span
            className="mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
            style={{ color: status.color, background: `color-mix(in oklab, ${status.color} 14%, transparent)` }}
          >
            <status.icon className="size-3" aria-hidden />
            {status.label}
          </span>
        </div>
      </div>

      <dl className="relative mx-5 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg border border-border p-2.5">
          <dt className="eyebrow">
            {p.status === "done" ? "Status" : p.needed !== null ? "Needed / mo" : "Remaining"}
          </dt>
          <dd className="num mt-1 text-sm font-semibold">
            {p.status === "done"
              ? "Complete"
              : p.needed !== null
                ? money(p.needed, { cents: false })
                : money(p.remaining, { cents: false })}
          </dd>
        </div>
        <div className="rounded-lg border border-border p-2.5">
          <dt className="eyebrow">{category ? "Your pace / mo" : "Finish"}</dt>
          <dd className="num mt-1 truncate text-sm font-semibold">
            {category ? money(p.pace, { cents: false }) : (deadline ?? "Whenever")}
          </dd>
        </div>
      </dl>

      <div className="relative mt-auto grid gap-3 p-5 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="flex min-w-0 items-center gap-1 truncate">
            {category ? (
              <>
                <Link2 className="size-3.5 shrink-0" aria-hidden /> {category.name}
              </>
            ) : (
              "Tracked by hand"
            )}
          </span>
          {p.status !== "done" && p.eta && <span>ETA {formatMonth(p.eta, locale)}</span>}
        </div>
        <Button variant="outline" className="w-full" onClick={onContribute}>
          <HandCoins /> Add money
        </Button>
      </div>
    </motion.article>
  )
}
