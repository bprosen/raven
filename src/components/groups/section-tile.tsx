import { motion } from "motion/react"
import { SECTION_COLOR, SECTION_LABEL, type Section, toneStyle } from "@/components/groups/sections"
import { Money } from "@/components/kit/animated-number"
import { ShareBar } from "@/components/kit/progress"
import { useMoney } from "@/hooks/use-money"
import { rise } from "@/lib/motion"

export function SectionTile({
  section,
  count,
  planned,
  actual,
  share,
  target,
}: {
  section: Section
  count: number
  planned: number
  actual: number
  share: number | null
  target: number | null
}) {
  const money = useMoney()
  const color = SECTION_COLOR(section)
  return (
    <motion.a
      variants={rise}
      href={`#group-${section}`}
      className="bg-surface px-5 py-4 outline-none transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      style={toneStyle(section)}
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: color }} aria-hidden />
          {SECTION_LABEL(section)}
        </span>
        <span className="text-xs text-faint">{count}</span>
      </div>
      <div className="display mt-1.5 text-[1.625rem]">
        <Money value={planned} />
      </div>
      <div className="mt-1 text-xs text-muted-foreground">
        {section === "income" ? "expected" : "planned"} · <span className="num">{money(actual, { cents: false })}</span>{" "}
        {section === "income" ? "received" : "spent"}
      </div>
      {share !== null && target !== null && (
        <div className="mt-3 grid gap-1.5">
          <ShareBar share={share} target={target} color={color} />
          <div className="flex justify-between text-[0.7rem] text-muted-foreground">
            <span className="num">{Math.round(share * 100)}% of income</span>
            <span>target {Math.round(target * 100)}%</span>
          </div>
        </div>
      )}
    </motion.a>
  )
}
