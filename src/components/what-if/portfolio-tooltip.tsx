import type { PortfolioPoint } from "@/domain/whatif"
import { useMoney } from "@/hooks/use-money"

export const SERIES = {
  balance: { label: "Expected balance", color: "var(--income)" },
  range: { label: "Likely range", color: "color-mix(in oklab, var(--income) 22%, transparent)" },
  contributed: { label: "Money you put in", color: "var(--muted-foreground)" },
}

export const horizonLabel = (m: number) => {
  const y = Math.floor(m / 12)
  const mo = m % 12
  return [y ? `${y} yr${y === 1 ? "" : "s"}` : "", mo ? `${mo} mo` : ""].filter(Boolean).join(" ")
}

export function PortfolioTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: { payload?: PortfolioPoint & { low: number; high: number } }[]
}) {
  const money = useMoney()
  const p = payload?.[0]?.payload
  if (!active || !p) return null
  const row = (label: string, color: string, value: string, dashed = false) => (
    <div className="flex items-center gap-2">
      <span
        className="h-0.5 w-3 shrink-0 rounded"
        style={{ background: dashed ? `repeating-linear-gradient(90deg, ${color} 0 3px, transparent 3px 5px)` : color }}
      />
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto pl-3 font-medium num">{value}</span>
    </div>
  )
  return (
    <div className="min-w-52 rounded-xl border border-border bg-popover px-3.5 py-2.5 text-xs text-popover-foreground shadow-(--overlay-shadow)">
      <div className="mb-1.5 font-medium">{p.month === 0 ? "Today" : `In ${horizonLabel(p.month)}`}</div>
      <div className="grid gap-1">
        {row("Expected", "var(--income)", money(p.balance, { cents: false }))}
        {row(
          "Likely range",
          SERIES.range.color,
          `${money(p.low, { cents: false })}–${money(p.high, { cents: false })}`,
        )}
        {row("Put in", "var(--muted-foreground)", money(p.contributed, { cents: false }), true)}
      </div>
      <div className="mt-1.5 flex justify-between border-t pt-1.5 text-muted-foreground">
        <span>Growth</span>
        <span className="num text-foreground">{money(p.balance - p.contributed, { cents: false, signed: true })}</span>
      </div>
    </div>
  )
}
