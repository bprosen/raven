import { AlertTriangle, CheckCircle2, CircleAlert, OctagonAlert } from "lucide-react"
import { motion } from "motion/react"
import type { ReactNode } from "react"
import type { BudgetStatus } from "@/domain/calc"
import { EASE_OUT } from "@/lib/motion"
import { cn } from "@/lib/utils"

/* ---------------------------------- Ring ---------------------------------- */

/**
 * Circular progress in the current `--tone` (or the accent).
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
  const paint = "var(--tone, var(--primary))"
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${Math.round(ratio * 100)}%`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={paint}
          strokeWidth={stroke}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: clamped }}
          transition={{ duration: 1.1, ease: EASE_OUT, delay: 0.15 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

/* --------------------------------- Status --------------------------------- */

const STATUS = {
  under: { label: "On track", icon: CheckCircle2, color: "var(--good)" },
  full: { label: "Fully used", icon: CheckCircle2, color: "var(--muted-foreground)" },
  funded: { label: "Funded", icon: CheckCircle2, color: "var(--good)" },
  near: { label: "Close to limit", icon: AlertTriangle, color: "var(--warn)" },
  over: { label: "Over budget", icon: OctagonAlert, color: "var(--bad)" },
  unbudgeted: { label: "No budget set", icon: CircleAlert, color: "var(--warn)" },
} as const satisfies Record<BudgetStatus, unknown>

export const statusMeta = (status: BudgetStatus) => STATUS[status]

/** Status is always icon + words, never color alone. */
export function StatusLabel({ status, className }: { status: BudgetStatus; className?: string }) {
  const meta = STATUS[status]
  const Icon = meta.icon
  return (
    <span
      className={cn("inline-flex items-center gap-1 text-[0.72rem] font-medium", className)}
      style={{ color: meta.color }}
    >
      <Icon className="size-3.5" aria-hidden />
      {meta.label}
    </span>
  )
}

/* ---------------------------------- Meter --------------------------------- */

/**
 * Spending against a limit, filled in the status color. Going over adds a
 * hatched cap; a notch marks where an even pace through the month would be.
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
  const color = STATUS[status].color
  const width = status === "unbudgeted" ? 1 : Math.min(1, ratio)
  return (
    <div className={cn("relative h-1.5 w-full rounded-full bg-muted", className)}>
      <motion.div
        className="absolute inset-y-0 left-0 rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${width * 100}%` }}
        transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.15 + Math.min(delay, 0.4) }}
      />
      {status === "over" && (
        <div
          className="absolute inset-y-0 right-0 w-4 rounded-r-full opacity-70"
          style={{ background: `repeating-linear-gradient(-45deg, ${color} 0 3px, transparent 3px 6px)` }}
          aria-hidden
        />
      )}
      {pace !== undefined && pace > 0 && pace < 1 && (
        <div
          className="absolute -top-[3px] h-3 w-0.5 rounded-full bg-foreground/60"
          style={{ left: `calc(${pace * 100}% - 1px)` }}
          title="Where an even pace through the month would be"
        />
      )}
    </div>
  )
}

/** A thin track filled to a share, with an optional target notch. */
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
    <div className="relative h-1.5 rounded-full bg-muted">
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, share * 100)}%` }}
        transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.15 + Math.min(delay, 0.4) }}
      />
      {target !== undefined && (
        <div
          className="absolute -top-[3px] h-3 w-0.5 rounded-full bg-foreground/70"
          style={{ left: `calc(${Math.min(100, target * 100)}% - 1px)` }}
          title={`Target ${Math.round(target * 100)}%`}
        />
      )}
    </div>
  )
}

/* -------------------------------- Sparkline ------------------------------- */

/** Tiny trend line in the current tone that draws itself in; the latest point is marked. */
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
        stroke="var(--tone, var(--primary))"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1, ease: EASE_OUT, delay: 0.25 }}
      />
      <motion.circle
        cx={last[0]}
        cy={last[1]}
        r={2.5}
        fill="var(--tone, var(--primary))"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
      />
    </svg>
  )
}
