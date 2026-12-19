import {
  Archive,
  Check,
  HandCoins,
  Link2,
  MoreHorizontal,
  OctagonAlert,
  Pencil,
  Trash2,
  TriangleAlert,
} from "lucide-react"
import { motion } from "motion/react"
import { useEffect, useRef } from "react"
import { toast } from "sonner"
import { Money } from "@/components/kit/animated-number"
import { IconTile } from "@/components/kit/item-icon"
import type { StatusInfo } from "@/components/kit/progress"
import { Ring, StatusText } from "@/components/kit/progress"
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

export const STATUS = {
  done: { label: "Reached", color: "var(--good)", icon: Check },
  "on-track": { label: "On track", color: "var(--muted-foreground)" },
  behind: { label: "Behind", color: "var(--warn)", icon: TriangleAlert, strong: true },
  overdue: { label: "Past due", color: "var(--bad)", icon: OctagonAlert, strong: true },
  open: { label: "No deadline", color: "var(--muted-foreground)" },
} satisfies Record<GoalStatus, StatusInfo>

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
      className={cn("relative flex flex-col border-t border-foreground", `tone-${goal.color}`)}
    >
      <header className="relative flex items-start gap-3 pt-4 pb-2">
        <IconTile icon={goal.icon} color="var(--tone)" className="size-10" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg leading-6 font-semibold">{goal.name}</h3>
          <p className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">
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

      <div className="relative flex items-center gap-5 py-3">
        <Ring ratio={p.ratio} label={`${goal.name} progress`} size={64} stroke={6}>
          <span className="num text-sm font-semibold">{Math.floor(Math.min(1, p.ratio) * 100)}%</span>
        </Ring>
        <div className="min-w-0">
          <div className="display text-2xl">
            <Money value={p.saved} />
          </div>
          <div className="num mt-1 text-sm text-muted-foreground">of {money(goal.target, { cents: false })}</div>
          <StatusText info={status} className="mt-2" />
        </div>
      </div>

      <dl className="relative grid grid-cols-2 border-y border-border text-xs">
        <div className="py-3 pr-3">
          <dt className="eyebrow">
            {p.status === "done" ? "Status" : p.needed !== null ? "Needed / mo" : "Remaining"}
          </dt>
          <dd className="num mt-1 text-[0.9375rem] font-semibold">
            {p.status === "done"
              ? "Complete"
              : p.needed !== null
                ? money(p.needed, { cents: false })
                : money(p.remaining, { cents: false })}
          </dd>
        </div>
        <div className="border-l border-border py-3 pl-4">
          <dt className="eyebrow">{category ? "Your pace / mo" : "Finish"}</dt>
          <dd className="num mt-1 truncate text-[0.9375rem] font-semibold">
            {category ? money(p.pace, { cents: false }) : (deadline ?? "Whenever")}
          </dd>
        </div>
      </dl>

      <div className="relative mt-auto grid gap-3 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[0.8125rem] text-muted-foreground">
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
