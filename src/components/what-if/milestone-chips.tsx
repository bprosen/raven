import { Flag } from "lucide-react"
import type { Cents } from "@/domain/types"
import { milestones, type PortfolioPoint } from "@/domain/whatif"
import { useMoney } from "@/hooks/use-money"
import { cn } from "@/lib/utils"
import { horizonLabel } from "./portfolio-tooltip"

const MILESTONES: Cents[] = [10_000_00, 50_000_00, 100_000_00, 250_000_00, 500_000_00, 1_000_000_00]

/** When the expected balance first reaches each round-number milestone. */
export function MilestoneChips({ points }: { points: PortfolioPoint[] }) {
  const money = useMoney()
  // Show every reached milestone plus the first one out of reach.
  const hits = milestones(points, MILESTONES).filter((m, i, all) => m.month !== null || all[i - 1]?.month !== null)
  if (hits.length === 0) return null
  return (
    <div className="flex flex-wrap gap-2">
      {hits.map((h) => (
        <span
          key={h.target}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
            h.month === null ? "bg-muted text-muted-foreground" : "tone-chip",
          )}
        >
          <Flag className="size-3" aria-hidden />
          {money(h.target, { cents: false, compact: true })}
          <span className="font-normal opacity-80">
            {h.month === null ? "not within horizon" : h.month === 0 ? "already there" : `in ${horizonLabel(h.month)}`}
          </span>
        </span>
      ))}
    </div>
  )
}
