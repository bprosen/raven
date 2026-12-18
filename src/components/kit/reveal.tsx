import { type HTMLMotionProps, motion } from "motion/react"
import { rise, stagger } from "@/lib/motion"

/** Reveals its <Rise> children in sequence when mounted. */
export function Stagger({
  gap = 0.05,
  delay = 0,
  ...props
}: HTMLMotionProps<"div"> & { gap?: number; delay?: number }) {
  return <motion.div variants={stagger(gap, delay)} initial="hidden" animate="show" {...props} />
}

/** One step of a <Stagger> sequence. */
export function Rise(props: HTMLMotionProps<"div">) {
  return <motion.div variants={rise} {...props} />
}
