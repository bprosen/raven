import { motion } from "motion/react"
import { Money } from "@/components/kit/animated-number"
import { rise } from "@/lib/motion"

/** One of the totals above the ledger. */
export function Figure({ label, value, signed }: { label: string; value: number; signed?: boolean }) {
  return (
    <motion.div variants={rise} className="bg-surface px-5 py-3.5">
      <div className="truncate text-[0.8125rem] text-muted-foreground">{label}</div>
      <div className="display mt-1 text-xl">
        <Money value={value} signed={signed} />
      </div>
    </motion.div>
  )
}
