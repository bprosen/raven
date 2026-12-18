import type { ReactNode } from "react"
import { Label } from "@/components/ui/label"
import { cssVars } from "@/lib/css"

/** Labeled range input showing its value (and an optional detail) on the right. */
export function SliderField({
  id,
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 0.01,
  display,
  detail,
  onDraggingChange,
}: {
  id: string
  label: string
  value: number
  onChange: (v: number) => void
  min?: number
  max: number
  step?: number
  display: string
  detail?: ReactNode
  /** True from pointer down on the thumb or track until the pointer is released anywhere. */
  onDraggingChange?: (dragging: boolean) => void
}) {
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <Label htmlFor={id}>{label}</Label>
        <span className="num">
          <span className="font-semibold">{display}</span>
          {detail && <span className="text-xs text-muted-foreground"> · {detail}</span>}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={() => {
          if (!onDraggingChange) return
          onDraggingChange(true)
          // The pointer can be released outside the input, so listen on the window.
          const end = () => {
            onDraggingChange(false)
            window.removeEventListener("pointerup", end)
            window.removeEventListener("pointercancel", end)
          }
          window.addEventListener("pointerup", end)
          window.addEventListener("pointercancel", end)
        }}
        className="range"
        style={cssVars({ "--fill": `${((value - min) / (max - min || 1)) * 100}%` })}
      />
    </div>
  )
}

/** A projected figure with an optional "was" comparison. */
export function Figure({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <dt className="eyebrow">{label}</dt>
      <dd className="display mt-1 text-lg">{value}</dd>
      {sub && <dd className="text-xs text-muted-foreground">{sub}</dd>}
    </div>
  )
}

export const horizonTick = (m: number) => (m === 0 ? "Now" : m % 12 === 0 ? `${m / 12}y` : `${m}m`)
export const yearsLabel = (months: number) =>
  months < 12 ? `${months} mo` : `${months / 12} yr${months === 12 ? "" : "s"}`
