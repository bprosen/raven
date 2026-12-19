import { motion } from "motion/react"
import { Money } from "@/components/kit/animated-number"
import { rise } from "@/lib/motion"

/** One of the totals above the ledger. */
export function Figure({ label, value, signed }: { label: string; value: number; signed?: boolean }) {
  return (
    <motion.div variants={rise} className="bg-background py-3.5 pr-3 pl-4 first:pl-0">
      <div className="eyebrow truncate">{label}</div>
      <div className="display mt-1 text-xl">
        <Money value={value} signed={signed} />
      </div>
    </motion.div>
  )
}
