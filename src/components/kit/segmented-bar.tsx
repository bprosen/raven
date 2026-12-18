import { motion } from "motion/react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { EASE_OUT } from "@/lib/motion"

export interface Segment {
  key: string
  label: string
  value: number
  color: string
  /** Text shown inside the block when it fits. */
  text?: string
  detail?: string
  /** Use dark ink for light/neutral fills (white is the default for saturated fills). */
  darkInk?: boolean
}

/**
 * Tall segmented bar: one whole split into parts with small gaps. It wipes in
 * from the left on mount; labels print inside only when a block is wide enough.
 */
export function SegmentedBar({
  segments,
  height = 32,
  ariaLabel,
}: {
  segments: Segment[]
  height?: number
  ariaLabel: string
}) {
  const total = segments.reduce((a, s) => a + Math.max(0, s.value), 0)
  if (total <= 0)
    return <div className="rounded-lg bg-muted" style={{ height }} role="img" aria-label={`${ariaLabel}: no data`} />
  return (
    <motion.fieldset
      className="m-0 flex w-full min-w-0 gap-[3px] border-0 p-0"
      style={{ height }}
      aria-label={ariaLabel}
      initial={{ clipPath: "inset(0 100% 0 0 round 10px)" }}
      animate={{ clipPath: "inset(0 0% 0 0 round 10px)" }}
      transition={{ duration: 1.2, ease: EASE_OUT, delay: 0.15 }}
    >
      {segments
        .filter((s) => s.value > 0)
        .map((s) => {
          const share = s.value / total
          return (
            <Tooltip key={s.key}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={`${s.label}: ${Math.round(share * 100)}%${s.detail ? `, ${s.detail}` : ""}`}
                  className={`flex min-w-0 cursor-default items-center rounded-md px-2.5 text-xs font-semibold outline-none transition-[filter] duration-200 hover:brightness-115 focus-visible:ring-2 focus-visible:ring-ring ${s.darkInk ? "text-foreground" : "text-(--on-data)"}`}
                  style={{ flexGrow: share, flexBasis: 0, background: s.color }}
                >
                  {share > 0.12 && <span className="truncate">{s.text ?? `${Math.round(share * 100)}%`}</span>}
                </button>
              </TooltipTrigger>
              <TooltipContent>
                <span className="font-medium">{s.label}</span> · {Math.round(share * 100)}%
                {s.detail ? ` · ${s.detail}` : ""}
              </TooltipContent>
            </Tooltip>
          )
        })}
    </motion.fieldset>
  )
}

export interface LegendItem {
  label: string
  color: string
  /** Mirror the mark: a box for bars/areas (default), a stroke for lines. */
  shape?: "box" | "line" | "dashed"
}

export function LegendKey({ color, shape = "box" }: Pick<LegendItem, "color" | "shape">) {
  if (shape === "box")
    return <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
  return (
    <svg width="14" height="4" className="shrink-0" aria-hidden>
      <line
        x1="1"
        y1="2"
        x2="13"
        y2="2"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={shape === "dashed" ? "3 3" : undefined}
      />
    </svg>
  )
}

export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <LegendKey color={i.color} shape={i.shape} />
          {i.label}
        </span>
      ))}
    </div>
  )
}

/** A legend whose items toggle series on and off (keyboard accessible). */
export function ToggleLegend({
  items,
  hidden,
  onToggle,
}: {
  items: (LegendItem & { key: string })[]
  hidden: Set<string>
  onToggle: (key: string) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
      {items.map((i) => {
        const off = hidden.has(i.key)
        return (
          <button
            key={i.key}
            type="button"
            aria-pressed={!off}
            onClick={() => onToggle(i.key)}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-[pressed=false]:opacity-45"
          >
            <LegendKey color={i.color} shape={i.shape} />
            <span className={off ? "line-through" : undefined}>{i.label}</span>
          </button>
        )
      })}
    </div>
  )
}
