/**
 * Motion language: shows what changed, then stops. Sections rise 10 px in
 * 0.5 s, one after another; the headline number is revealed, bars fill to
 * their value and lines draw from left to right; money past a limit arrives
 * last. Forms slide in from the right in 0.32 s. Nothing loops or bounces.
 * The root wraps the app in <MotionConfig reducedMotion="user">, so all of
 * this becomes instant for people who ask for less motion.
 */
import type { Transition, Variants } from "motion/react"

export const EASE_OUT = [0.2, 0.7, 0.2, 1] as const

/** UI feedback: selection indicators, layout shifts. */
export const spring: Transition = { type: "spring", stiffness: 500, damping: 45, mass: 0.8 }

/** Content settling in after navigation. */
export const rise: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT } },
}

/** Container that reveals its `rise` children in sequence. */
export const stagger = (gap = 0.07, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
})

/** Usage bars: the fill grows to its value, then any overflow, then the pace tick. */
export const METER = {
  fill: { duration: 0.8, delay: 0.25 },
  over: { duration: 0.45, delay: 0.95 },
  pace: { duration: 0.3, delay: 1 },
} as const
