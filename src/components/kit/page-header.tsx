import { motion } from "motion/react"
import type { ReactNode } from "react"
import { rise } from "@/lib/motion"

/** Page title row: title, optional context and description, actions on the right. */
export function PageHeader({
  title,
  description,
  meta,
  children,
}: {
  title: string
  description?: ReactNode
  /** Small context shown beside the title, e.g. the month or scope. */
  meta?: ReactNode
  children?: ReactNode
}) {
  return (
    <motion.header variants={rise} className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-1">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-baseline gap-x-3 text-[1.875rem] leading-[2.375rem] font-semibold tracking-[-0.018em]">
          {title}
          {meta && <span className="text-[0.9375rem] font-normal tracking-normal text-muted-foreground">{meta}</span>}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-[1.0625rem] leading-[1.625rem] text-muted-foreground text-pretty">
            {description}
          </p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </motion.header>
  )
}
