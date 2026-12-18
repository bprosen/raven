import { useMotionValueEvent, useReducedMotion, useSpring } from "motion/react"
import { useEffect, useRef } from "react"
import { useMoney } from "@/hooks/use-money"
import { cn } from "@/lib/utils"

interface Props {
  value: number
  format: (value: number) => string
  className?: string
}

/**
 * A number that counts up on first render and eases to each new value.
 * Frames write straight to the DOM (no React render per frame); screen
 * readers get the final value only.
 */
export function AnimatedNumber({ value, format, className }: Props) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  const spring = useSpring(reduce ? value : 0, { stiffness: 120, damping: 26 })

  useEffect(() => {
    if (reduce) spring.jump(value)
    else spring.set(value)
  }, [spring, value, reduce])

  useMotionValueEvent(spring, "change", (v) => {
    if (ref.current) ref.current.textContent = format(Math.round(v))
  })

  return (
    <span className={cn("num", className)}>
      <span ref={ref} aria-hidden>
        {format(reduce ? value : 0)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </span>
  )
}

/** Money in the user's currency that animates between values. */
export function Money({
  value,
  cents = false,
  compact = false,
  signed = false,
  className,
}: {
  value: number
  cents?: boolean
  compact?: boolean
  signed?: boolean
  className?: string
}) {
  const money = useMoney()
  return <AnimatedNumber value={value} format={(v) => money(v, { cents, compact, signed })} className={className} />
}

/** A ratio shown as a whole percentage, animated. */
export function Percent({ value, className }: { value: number; className?: string }) {
  return (
    <AnimatedNumber value={Math.round(value * 1000)} format={(v) => `${Math.round(v / 10)}%`} className={className} />
  )
}
