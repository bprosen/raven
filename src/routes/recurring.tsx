import { createFileRoute } from "@tanstack/react-router"
import { CalendarCheck, Pencil, Plus } from "lucide-react"
import { motion } from "motion/react"
import { useState } from "react"
import { toast } from "sonner"
import { RecurringDialog } from "@/components/dialogs/recurring-dialog"
import { Money, Percent } from "@/components/kit/animated-number"
import { IconTile } from "@/components/kit/item-icon"
import { PageHeader } from "@/components/kit/page-header"
import { Panel } from "@/components/kit/panel"
import { Stagger } from "@/components/kit/reveal"
import { STAT_STRIP, Stat } from "@/components/kit/stat"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { categoryMap, sum } from "@/domain/calc"
import { firstDay, formatDate, formatMonth, lastDay, parseISODate, today } from "@/domain/dates"
import { FREQUENCY_LABEL, monthlyEquivalent, nextOccurrence, occurrences } from "@/domain/recurring"
import type { RecurringRule } from "@/domain/types"
import { useLocale, useMoney } from "@/hooks/use-money"
import { EASE_OUT } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { useBudget } from "@/store/budget-store"

export const Route = createFileRoute("/recurring")({ component: RecurringPage })

function RecurringPage() {
  const recurring = useBudget((s) => s.recurring)
  const categories = useBudget((s) => s.categories)
  const transactions = useBudget((s) => s.transactions)
  const month = useBudget((s) => s.month)
  const post = useBudget((s) => s.postRecurring)
  const [dialog, setDialog] = useState<{ open: boolean; rule?: RecurringRule }>({ open: false })
  const locale = useLocale()
  const now = today()
  const cats = categoryMap(categories)

  const active = recurring.filter((r) => r.active)
  const monthlyOut = sum(active.filter((r) => r.type === "expense").map(monthlyEquivalent))
  const monthlyIn = sum(active.filter((r) => r.type === "income").map(monthlyEquivalent))
  const subscriptions = active.filter((r) => r.type === "expense" && cats.get(r.categoryId)?.group === "wants")
  const subsYearly = sum(subscriptions.map(monthlyEquivalent)) * 12

  const schedule = recurring
    .flatMap((r) => occurrences(r, firstDay(month), lastDay(month)).map((date) => ({ rule: r, date })))
    .sort((a, b) => a.date.localeCompare(b.date))
  const posted = new Set(transactions.filter((t) => t.recurringId).map((t) => `${t.recurringId}|${t.date}`))
  const due = schedule.filter((s) => s.date <= now && !posted.has(`${s.rule.id}|${s.date}`)).length

  const sorted = [...recurring].sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      a.type.localeCompare(b.type) ||
      monthlyEquivalent(b) - monthlyEquivalent(a),
  )

  return (
    <Stagger className="grid gap-4 md:gap-5">
      <PageHeader title="Recurring" description="Bills, subscriptions, transfers and paychecks on a schedule.">
        <Button variant="outline" onClick={() => setDialog({ open: true })}>
          <Plus /> New rule
        </Button>
        <Button
          variant="default"
          disabled={due === 0}
          onClick={() => {
            const n = post(month)
            toast.success(`Posted ${n} transaction${n === 1 ? "" : "s"}`)
          }}
        >
          <CalendarCheck /> {due > 0 ? `Post ${due} due` : "All posted"}
        </Button>
      </PageHeader>

      <div className={STAT_STRIP}>
        <Stat
          label="Fixed out / month"
          value={<Money value={monthlyOut} />}
          hint={`${active.filter((r) => r.type === "expense").length} active rules`}
          tone="amber"
        />
        <Stat
          label="Scheduled in / month"
          value={<Money value={monthlyIn} />}
          hint="from recurring rules"
          tone="emerald"
        />
        <Stat
          label="Committed income"
          value={<Percent value={monthlyIn ? monthlyOut / monthlyIn : 0} />}
          hint="lower means more flexibility"
          tone="sky"
        />
        <Stat
          label="Subscriptions / year"
          value={<Money value={subsYearly} />}
          hint={`${subscriptions.length} lifestyle subscriptions`}
          tone="rose"
        />
      </div>

      <div className="grid gap-4 md:gap-5 xl:grid-cols-3">
        <Panel
          flush
          className="xl:col-span-2"
          tone="amber"
          title={`${recurring.length} schedules`}
          description="Monthly equivalent puts weekly and yearly costs on the same footing"
        >
          <ul className="border-t border-hairline">
            {sorted.length === 0 && (
              <li className="px-5 py-12 text-center text-sm text-muted-foreground">
                No recurring rules yet. Add rent, subscriptions or your paycheck to forecast the month.
              </li>
            )}
            {sorted.map((r) => (
              <RuleRow key={r.id} rule={r} onEdit={() => setDialog({ open: true, rule: r })} />
            ))}
          </ul>
        </Panel>

        <Panel
          tone="sky"
          title={formatMonth(month, locale)}
          description={`${schedule.length} occurrences · ${due} due and not posted`}
        >
          <Timeline schedule={schedule} posted={posted} now={now} />
        </Panel>
      </div>

      <RecurringDialog
        open={dialog.open}
        rule={dialog.rule}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
    </Stagger>
  )
}

function RuleRow({ rule: r, onEdit }: { rule: RecurringRule; onEdit: () => void }) {
  const money = useMoney()
  const locale = useLocale()
  const categories = useBudget((s) => s.categories)
  const save = useBudget((s) => s.saveRecurring)
  const cat = categories.find((c) => c.id === r.categoryId)
  const next = nextOccurrence(r, today())
  return (
    <motion.li
      initial={false}
      animate={{ opacity: r.active ? 1 : 0.55 }}
      transition={{ duration: 0.15 }}
      className="group flex items-center gap-3 border-b border-hairline px-5 py-3 transition-colors last:border-b-0 hover:bg-muted/30"
    >
      <IconTile icon={cat?.icon ?? "tag"} className="size-9" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{r.name}</div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded-full border border-border px-2 py-px text-[0.68rem]">
            {FREQUENCY_LABEL[r.frequency]}
          </span>
          <span className="truncate">{next ? `next ${formatDate(next, locale)}` : "no upcoming date"}</span>
        </div>
      </div>
      <div className="text-right">
        <div className="num text-sm font-semibold" style={{ color: r.type === "income" ? "var(--good)" : undefined }}>
          {r.type === "income" ? "+" : "−"}
          {money(r.amount)}
        </div>
        <div className="num text-xs text-faint">{money(monthlyEquivalent(r), { cents: false })}/mo</div>
      </div>
      <Switch
        checked={r.active}
        aria-label={r.active ? `Pause ${r.name}` : `Resume ${r.name}`}
        onCheckedChange={(on) => {
          save({ ...r, active: on })
          toast(on ? `${r.name} resumed` : `${r.name} paused`)
        }}
      />
      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.name}`} onClick={onEdit}>
        <Pencil />
      </Button>
    </motion.li>
  )
}

/** Month as a vertical track; the filled part of the line runs up to today. */
function Timeline({
  schedule,
  posted,
  now,
}: {
  schedule: { rule: RecurringRule; date: string }[]
  posted: Set<string>
  now: string
}) {
  const money = useMoney()
  const locale = useLocale()
  if (schedule.length === 0) return <p className="text-sm text-muted-foreground">Nothing scheduled this month.</p>
  const pastCount = schedule.filter((s) => s.date <= now).length
  const filled = pastCount / schedule.length
  return (
    <ol className="relative grid gap-4 pl-6">
      <span className="absolute top-1 bottom-1 left-[7px] w-px bg-border" aria-hidden />
      <motion.span
        className="absolute top-1 left-[7px] w-px bg-primary"
        initial={{ height: 0 }}
        animate={{ height: `calc(${filled * 100}% - 0.5rem)` }}
        transition={{ duration: 1.4, ease: EASE_OUT, delay: 0.3 }}
        aria-hidden
      />
      {schedule.map(({ rule, date }) => {
        const isPosted = posted.has(`${rule.id}|${date}`)
        const isDue = date <= now && !isPosted
        const color = isPosted ? "var(--good)" : isDue ? "var(--warn)" : "var(--faint)"
        return (
          <li key={`${rule.id}-${date}`} className="relative text-sm">
            <span className="absolute top-1.5 -left-[22px] grid size-3 place-items-center" aria-hidden>
              <span
                className={cn("size-3 rounded-full border-2 border-background")}
                style={{ background: color, boxShadow: isPosted || isDue ? `0 0 10px ${color}` : undefined }}
              />
            </span>
            <div className="flex justify-between gap-2">
              <span className="truncate font-medium">{rule.name}</span>
              <span className="num">{money(rule.amount, { cents: false })}</span>
            </div>
            <div className="text-xs text-muted-foreground">
              {parseISODate(date).toLocaleDateString(locale, { weekday: "short", day: "numeric" })} ·{" "}
              <span style={{ color: isPosted ? "var(--good)" : isDue ? "var(--warn)" : undefined }}>
                {isPosted ? "posted" : isDue ? "due, not posted" : "upcoming"}
              </span>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
