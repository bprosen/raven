import { Check, CircleAlert, type LucideIcon, OctagonAlert, TriangleAlert } from "lucide-react"
import { motion } from "motion/react"
import type { ReactNode } from "react"
import type { BudgetStatus } from "@/domain/calc"
import { EASE_OUT, METER } from "@/lib/motion"
import { cn } from "@/lib/utils"

/* ---------------------------------- Ring ---------------------------------- */

/**
 * Circular progress in the current `--tone` (or the main series).
 */
export function Ring({
  ratio,
  size = 88,
  stroke = 8,
  label,
  children,
}: {
  ratio: number
  size?: number
  stroke?: number
  label: string
  children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const clamped = Math.max(0, Math.min(1, ratio))
  const paint = "var(--tone, var(--needs))"
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${Math.round(ratio * 100)}%`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={paint}
          strokeWidth={stroke}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: clamped }}
          transition={{ duration: 1.1, ease: [0.4, 0, 0.2, 1], delay: 0.3 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

/* --------------------------------- Status --------------------------------- */

export interface StatusInfo {
  label: string
  color: string
  /** Shown only when the status asks for a decision (or confirms one). */
  icon?: LucideIcon
  /** Bold when the status needs attention. */
  strong?: boolean
}

const STATUS = {
  under: { label: "On track", color: "var(--muted-foreground)" },
  full: { label: "Fully used", color: "var(--muted-foreground)" },
  funded: { label: "Funded", icon: Check, color: "var(--good)" },
  near: { label: "Close to limit", icon: TriangleAlert, color: "var(--warn)", strong: true },
  over: { label: "Over budget", icon: OctagonAlert, color: "var(--bad)", strong: true },
  unbudgeted: { label: "No budget set", icon: CircleAlert, color: "var(--warn)", strong: true },
} as const satisfies Record<BudgetStatus, StatusInfo>

export const statusMeta = (status: BudgetStatus): StatusInfo => STATUS[status]

/** Status is always words, with an icon when it needs a decision. Never color alone. */
export function StatusText({ info, className }: { info: StatusInfo; className?: string }) {
  const Icon = info.icon
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[0.8125rem] leading-[1.125rem] whitespace-nowrap",
        info.strong ? "font-semibold" : "font-normal",
        className,
      )}
      style={{ color: info.color }}
    >
      {Icon && <Icon className="size-3.5" strokeWidth={1.6} aria-hidden />}
      {info.label}
    </span>
  )
}

export function StatusLabel({ status, className }: { status: BudgetStatus; className?: string }) {
  return <StatusText info={STATUS[status]} className={className} />
}

/* ---------------------------------- Meter --------------------------------- */

/**
 * Spending against a limit. The fill is the main series; money past the
 * limit is red and arrives last, and the scale shrinks so the limit sits
 * where the main fill ends. The tick marks where an even pace through the
 * month would be.
 */
export function Meter({
  ratio,
  status,
  pace,
  className,
  delay = 0,
}: {
  ratio: number
  status: BudgetStatus
  pace?: number
  className?: string
  delay?: number
}) {
  const extra = Math.min(delay, 0.4)
  const unbudgeted = status === "unbudgeted"
  // Only overspending shows red: a savings category past its target is "funded", not over.
  const over = status === "over" && ratio > 1
  // Spending with nothing available (ratio = ∞) has no limit to place on the bar.
  const finite = Number.isFinite(ratio)
  // When over, the bar spans 0..ratio, so the limit lands at 1 / ratio; with
  // nothing available the limit is 0 and all of it is past the limit.
  const scale = over ? ratio : 1
  const fill = unbudgeted ? 1 : !finite ? (over ? 0 : 1) : Math.max(0, Math.min(1, ratio)) / scale
  const tick = pace !== undefined && pace > 0 && pace < 1 && !unbudgeted && finite ? pace / scale : undefined
  const label = unbudgeted
    ? "No budget set"
    : !finite
      ? over
        ? "Over budget, nothing was available"
        : "Nothing was available"
      : `${Math.round(ratio * 100)}% used`
  return (
    <span
      role="img"
      aria-label={label}
      className={cn("relative block h-2 w-full min-w-[60px] bg-(--track)", className)}
    >
      <motion.span
        className="absolute inset-y-0 left-0 origin-left"
        style={{ width: `${fill * 100}%`, background: unbudgeted ? "var(--unassigned)" : "var(--needs)" }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ ...METER.fill, delay: METER.fill.delay + extra, ease: EASE_OUT }}
      />
      {over && (
        <motion.span
          className="absolute inset-y-0 right-0 origin-left bg-(--bad)"
          style={{ left: `${fill * 100}%` }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ ...METER.over, delay: METER.over.delay + extra, ease: "easeOut" }}
        />
      )}
      {tick !== undefined && (
        <motion.span
          className="absolute -top-[3px] h-3.5 w-0.5 bg-foreground shadow-[0_0_0_1px_var(--background)]"
          style={{ left: `${tick * 100}%` }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ ...METER.pace, delay: METER.pace.delay + extra }}
          title="Where an even pace through the month would be"
        />
      )}
    </span>
  )
}

/** A thin track filled to a share, with an optional target tick. */
export function ShareBar({
  share,
  target,
  color,
  delay = 0,
}: {
  share: number
  target?: number
  color: string
  delay?: number
}) {
  return (
    <div className="relative h-2 bg-(--track)">
      <motion.div
        className="h-full origin-left"
        style={{ background: color, width: `${Math.min(100, share * 100)}%` }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ ...METER.fill, delay: METER.fill.delay + Math.min(delay, 0.4), ease: EASE_OUT }}
      />
      {target !== undefined && (
        <div
          className="absolute -top-[3px] h-3.5 w-0.5 bg-foreground shadow-[0_0_0_1px_var(--background)]"
          style={{ left: `${Math.min(100, target * 100)}%` }}
          title={`Target ${Math.round(target * 100)}%`}
        />
      )}
    </div>
  )
}

/* -------------------------------- Sparkline ------------------------------- */

/** Tiny trend line in the main series that draws itself in; the latest point is marked. */
export function Sparkline({ values, width = 72, height = 28 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * (width - 4) + 2,
    height - 3 - ((v - min) / span) * (height - 6),
  ])
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x?.toFixed(1)},${y?.toFixed(1)}`).join(" ")
  const last = pts[pts.length - 1] ?? [0, 0]
  return (
    <svg width={width} height={height} className="shrink-0 overflow-visible" aria-hidden>
      <motion.path
        d={d}
        fill="none"
        stroke="var(--needs)"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, ease: [0.4, 0, 0.2, 1], delay: 0.3 }}
      />
      <motion.circle
        cx={last[0]}
        cy={last[1]}
        r={2.5}
        fill="var(--needs)"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 1.25 }}
      />
    </svg>
  )
}
