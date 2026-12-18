import { motion } from "motion/react"
import { daysInMonth } from "@/domain/dates"
import { EASE_OUT } from "@/lib/motion"

/* ---------------------------------- Hero ---------------------------------- */

/** "Day 25 of 30" with a thin progress track: how far through the month we are. */
export function MonthProgress({ month, progress }: { month: string; progress: number }) {
  const days = daysInMonth(month)
  const label =
    progress <= 0 ? "Not started" : progress >= 1 ? "Month closed" : `Day ${Math.round(progress * days)} of ${days}`
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="num">{label}</span>
      <div className="h-1 w-28 overflow-hidden rounded-full bg-muted" aria-hidden>
        <motion.div
          className="h-full rounded-full sheen-bg"
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(1, progress) * 100}%` }}
          transition={{ duration: 1, ease: EASE_OUT, delay: 0.2 }}
        />
      </div>
    </div>
  )
}
