import type { ReactNode } from "react"
import { useMoney } from "@/hooks/use-money"

interface Item {
  dataKey?: string | number
  name?: string | number
  value?: number | string | null
  color?: string
  payload?: Record<string, unknown>
}

interface Props {
  active?: boolean
  payload?: Item[]
  label?: string | number
  labelFormatter?: (label: string | number, payload: Item[]) => ReactNode
  /** Map a dataKey to a display name + color (falls back to the series). */
  series?: Record<string, { label: string; color: string }>
  footer?: (payload: Item[]) => ReactNode
}

/** Shared chart tooltip: frosted card, label on top, one row per series. */
export function MoneyTooltip({ active, payload, label, labelFormatter, series, footer }: Props) {
  const money = useMoney()
  if (!active || !payload?.length) return null
  const rows = payload.filter((p) => p.value !== null && p.value !== undefined)
  return (
    <TooltipCard
      title={label !== undefined ? (labelFormatter ? labelFormatter(label, payload) : label) : undefined}
      footer={footer?.(payload)}
    >
      {rows.map((p) => {
        const key = String(p.dataKey ?? p.name)
        const meta = series?.[key]
        return (
          <TooltipRow key={key} color={meta?.color ?? p.color ?? "currentColor"} label={meta?.label ?? String(p.name)}>
            {money(Number(p.value))}
          </TooltipRow>
        )
      })}
    </TooltipCard>
  )
}

export function TooltipCard({
  title,
  children,
  footer,
}: {
  title?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="min-w-44 rounded-xl border border-border bg-popover px-3.5 py-2.5 text-xs text-popover-foreground shadow-(--overlay-shadow)">
      {title !== undefined && <div className="mb-2 font-semibold">{title}</div>}
      <div className="grid gap-1.5">{children}</div>
      {footer && <div className="mt-2 border-t border-hairline pt-2">{footer}</div>}
    </div>
  )
}

export function TooltipRow({ color, label, children }: { color: string; label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="size-2 shrink-0 rounded-full" style={{ background: color }} />
      <span className="text-muted-foreground">{label}</span>
      <span className="num ml-auto pl-4 font-medium">{children}</span>
    </div>
  )
}
