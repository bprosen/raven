import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react"
import { motion } from "motion/react"
import type { ReactNode } from "react"
import { rise } from "@/lib/motion"
import type { Tone } from "@/lib/nav"
import { cn } from "@/lib/utils"
import { useSpotlight } from "./panel"
import { Sparkline } from "./progress"

interface StatProps {
  label: string
  value: ReactNode
  /** Fractional change vs the previous period; null when not comparable. */
  delta?: number | null
  upIsGood?: boolean
  deltaLabel?: string
  /** "percent" = relative change; "points" = absolute change of a ratio. */
  deltaFormat?: "percent" | "points"
  trend?: number[]
  hint?: ReactNode
  tone?: Tone
  className?: string
}

/** Wraps Stat cells into one bordered strip with hairline dividers. */
export const STAT_STRIP =
  "grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border shadow-(--card-shadow) sm:grid-cols-2 xl:grid-cols-4"

/** A headline figure: label, value, change vs last period, optional trend. Lives in a STAT_STRIP. */
export function Stat({
  label,
  value,
  delta,
  upIsGood = true,
  deltaLabel = "vs last month",
  deltaFormat = "percent",
  trend,
  hint,
  tone = "violet",
  className,
}: StatProps) {
  const onPointerMove = useSpotlight()
  return (
    <motion.div
      variants={rise}
      onPointerMove={onPointerMove}
      className={cn("spotlight bg-surface px-5 py-4", `tone-${tone}`, className)}
    >
      <div className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
        <span className="size-1.5 rounded-full bg-(--tone)" aria-hidden />
        {label}
      </div>
      <div className="mt-1.5 flex items-end justify-between gap-3">
        <div className="display text-[1.625rem]">{value}</div>
        {trend && <Sparkline values={trend} />}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
        {delta !== undefined && <Delta value={delta} upIsGood={upIsGood} format={deltaFormat} />}
        <span className="text-faint">{delta !== undefined ? deltaLabel : hint}</span>
      </div>
      {delta !== undefined && hint && <div className="mt-0.5 text-xs text-faint">{hint}</div>}
    </motion.div>
  )
}

/** Change badge: direction by arrow and words for screen readers, good/bad by color. */
export function Delta({
  value,
  upIsGood = true,
  format = "percent",
}: {
  value: number | null
  upIsGood?: boolean
  format?: "percent" | "points"
}) {
  const dir = value == null || Math.abs(value) < 0.005 ? 0 : value > 0 ? 1 : -1
  const good = dir === 0 ? null : dir > 0 === upIsGood
  const Arrow = dir > 0 ? ArrowUpRight : dir < 0 ? ArrowDownRight : Minus
  const color = good === true ? "var(--good)" : good === false ? "var(--bad)" : "var(--muted-foreground)"
  return (
    <span className="num inline-flex items-center gap-0.5 font-medium" style={{ color }}>
      <Arrow className="size-3" aria-hidden />
      {value == null ? "—" : `${Math.abs(value * 100).toFixed(0)}${format === "points" ? " pts" : "%"}`}
      <span className="sr-only">{good === null ? "" : good ? "(better)" : "(worse)"}</span>
    </span>
  )
}
