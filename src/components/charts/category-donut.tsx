import { useState } from "react"
import { Cell, Pie, PieChart, Sector } from "recharts"
import { TooltipCard, TooltipRow } from "@/components/charts/money-tooltip"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import type { CategoryAmount } from "@/domain/calc"
import { useMoney } from "@/hooks/use-money"

/* ----------------------------- Category donut ----------------------------- */

export const OTHER_COLOR = "color-mix(in oklab, var(--muted-foreground) 45%, transparent)"
export const GROUP_TOKEN = { needs: "var(--needs)", wants: "var(--wants)", savings: "var(--savings)" } as const

export interface Slice {
  key: string
  label: string
  value: number
  color: string
}

/**
 * Top categories as slices, the rest folded into "Everything else".
 * Each slice wears its budget group's color (needs blue, wants orange…),
 * stepping darker within a group, so color means the same thing everywhere.
 */
export function toSlices(rows: CategoryAmount[], max = 6): Slice[] {
  const seen: Record<string, number> = {}
  const top = rows.slice(0, max).map((r) => {
    const group = r.category.group ?? "wants"
    const step = seen[group] ?? 0
    seen[group] = step + 1
    return {
      key: r.category.id,
      label: r.category.name,
      value: r.amount,
      color: `color-mix(in oklab, ${GROUP_TOKEN[group]} ${100 - step * 22}%, var(--background))`,
    }
  })
  const rest = rows.slice(max).reduce((a, r) => a + r.amount, 0)
  return rest > 0 ? [...top, { key: "other", label: "Everything else", value: rest, color: OTHER_COLOR }] : top
}

/**
 * Donut of spending by category. Hovering (or focusing via the list beside
 * it, see the Overview) pops the slice out and shows it in the center.
 */
export function CategoryDonut({
  slices,
  active,
  onActive,
  size = 240,
}: {
  slices: Slice[]
  active: number | null
  onActive: (index: number | null) => void
  size?: number
}) {
  const money = useMoney()
  const total = slices.reduce((a, s) => a + s.value, 0)
  const current = active !== null ? slices[active] : undefined
  const [mounted, setMounted] = useState(false)
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <ChartContainer config={{}} className="aspect-square size-full" initialDimension={{ width: size, height: size }}>
        <PieChart>
          <ChartTooltip
            content={({ active: a, payload }) => {
              // Safe: the Pie is only ever given Slice rows, which Recharts echoes back untyped.
              const s = payload?.[0]?.payload as Slice | undefined
              if (!a || !s) return null
              return (
                <TooltipCard>
                  <TooltipRow color={s.color} label={s.label}>
                    {money(s.value, { cents: false })}
                  </TooltipRow>
                </TooltipCard>
              )
            }}
          />
          <Pie
            data={slices}
            dataKey="value"
            nameKey="label"
            innerRadius="72%"
            outerRadius="94%"
            paddingAngle={1}
            cornerRadius={2}
            stroke="none"
            startAngle={90}
            endAngle={-270}
            onMouseEnter={(_, i) => onActive(i)}
            onMouseLeave={() => onActive(null)}
            onAnimationEnd={() => setMounted(true)}
            animationDuration={900}
            animationEasing="ease-out"
            shape={(props: Parameters<typeof Sector>[0] & { index?: number }) => {
              const isActive = mounted && props.index === active
              return <Sector {...props} outerRadius={(Number(props.outerRadius) || 0) + (isActive ? 5 : 0)} />
            }}
          >
            {slices.map((s, i) => (
              <Cell
                key={s.key}
                fill={s.color}
                fillOpacity={active === null || active === i ? 1 : 0.35}
                style={{ transition: "fill-opacity 250ms" }}
              />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div className="grid max-w-[60%] justify-items-center">
          <span className="truncate text-xs text-muted-foreground">{current ? current.label : "Spent"}</span>
          <span className="display mt-0.5 text-xl">
            {money(current ? current.value : total, { cents: false, compact: (current?.value ?? total) >= 100_000_00 })}
          </span>
          <span className="num mt-1 text-xs text-muted-foreground">
            {current && total ? `${Math.round((current.value / total) * 100)}% of spending` : `${slices.length} groups`}
          </span>
        </div>
      </div>
    </div>
  )
}
