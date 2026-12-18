import { motion } from "motion/react"
import { AnimatedNumber } from "@/components/kit/animated-number"
import { Panel } from "@/components/kit/panel"
import type { emergencyCoverage } from "@/domain/goals"
import { useMoney } from "@/hooks/use-money"
import { EASE_OUT } from "@/lib/motion"

export const COVERAGE_TARGET = 6

export function CoveragePanel({
  coverage,
  hasEmergency,
  className,
}: {
  coverage: ReturnType<typeof emergencyCoverage>
  hasEmergency: boolean
  className?: string
}) {
  const money = useMoney()
  const pct = Math.min(1, coverage.months / COVERAGE_TARGET)
  const tone = coverage.months >= COVERAGE_TARGET ? "emerald" : coverage.months >= 3 ? "teal" : "amber"
  return (
    <Panel
      className={className}
      tone={tone}
      title="Emergency coverage"
      description="Months of essential spending your emergency funds would cover"
    >
      {!hasEmergency ? (
        <p className="text-sm text-muted-foreground">
          Mark a goal as an emergency fund to see how many months of needs it covers.
        </p>
      ) : coverage.monthlyNeeds === 0 ? (
        <p className="text-sm text-muted-foreground">
          {money(coverage.saved, { cents: false })} saved. Coverage appears once you have a month of needs spending.
        </p>
      ) : (
        <div className="grid gap-5">
          <div className="flex items-end gap-3">
            <span className="display text-[2rem]">
              <AnimatedNumber value={Math.round(coverage.months * 10)} format={(v) => (v / 10).toFixed(1)} />
            </span>
            <span className="pb-2 text-muted-foreground">of {COVERAGE_TARGET} months</span>
          </div>
          <div>
            <div className="grid grid-cols-6 gap-1">
              {Array.from({ length: COVERAGE_TARGET }, (_, i) => {
                const fill = Math.max(0, Math.min(1, coverage.months - i))
                return (
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed month slots
                  <div key={i} className="h-3 overflow-hidden rounded-full bg-muted">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: "var(--tone)", boxShadow: "0 0 10px var(--tone)" }}
                      initial={{ width: 0 }}
                      animate={{ width: `${fill * 100}%` }}
                      transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.3 + i * 0.12 }}
                    />
                  </div>
                )
              })}
            </div>
            <div className="mt-2 grid grid-cols-6 text-[0.68rem] text-faint">
              {Array.from({ length: COVERAGE_TARGET }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed month slots
                <span key={i} className="text-right">
                  {i + 1} mo
                </span>
              ))}
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {money(coverage.saved, { cents: false })} saved · needs average{" "}
            {money(coverage.monthlyNeeds, { cents: false })}/mo.{" "}
            {pct < 1
              ? `${money(Math.max(0, COVERAGE_TARGET * coverage.monthlyNeeds - coverage.saved), { cents: false })} more reaches ${COVERAGE_TARGET} months.`
              : "You're fully covered."}
          </p>
        </div>
      )}
    </Panel>
  )
}
