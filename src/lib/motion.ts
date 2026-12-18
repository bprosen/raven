/**
 * Motion language: noticeable but brief. Content rises into place on
 * navigation, numbers count to their value, charts and meters draw in, and
 * selection indicators slide. Nothing loops or bounces. The root wraps the
 * app in <MotionConfig reducedMotion="user">, so all of this becomes instant
 * for people who ask for less motion.
 */
import type { Transition, Variants } from "motion/react"

export const EASE_OUT = [0.16, 1, 0.3, 1] as const

/** UI feedback: selection indicators, layout shifts. */
export const spring: Transition = { type: "spring", stiffness: 450, damping: 38, mass: 0.8 }

/** Content settling in after navigation. */
export const rise: Variants = {
  hidden: { opacity: 0, y: 10, filter: "blur(3px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.5, ease: EASE_OUT } },
}

/** Container that reveals its `rise` children in sequence. */
export const stagger = (gap = 0.05, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
})
