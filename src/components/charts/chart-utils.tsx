import { useMoney } from "@/hooks/use-money"

export const GRID = { stroke: "var(--gridline)", strokeDasharray: undefined, vertical: false } as const
export const AXIS = { tickLine: false, axisLine: false, tickMargin: 10, fontSize: 11 } as const
export const ANIM = { animationDuration: 900, animationEasing: "ease-out" as const }

export function useAxisMoney() {
  const money = useMoney()
  return (v: number) => money(v, { compact: Math.abs(v) >= 1_000_00, cents: false })
}

export function VerticalFade({ id, color, top = 0.35 }: { id: string; color: string; top?: number }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={color} stopOpacity={top} />
      <stop offset="100%" stopColor={color} stopOpacity={0} />
    </linearGradient>
  )
}
