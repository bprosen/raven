import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Panel } from "@/components/kit/panel"
import { PresetButton } from "@/components/kit/preset-button"
import { SegmentedBar } from "@/components/kit/segmented-bar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ruleSplitSchema } from "@/domain/schemas"
import { BUDGET_GROUPS, type RuleSplit } from "@/domain/types"
import { GROUP_COLOR, GROUP_LABEL } from "@/lib/labels"
import { useBudget } from "@/store/budget-store"

export const PRESETS: { label: string; rule: RuleSplit }[] = [
  { label: "50/30/20", rule: { needs: 50, wants: 30, savings: 20 } },
  { label: "60/20/20", rule: { needs: 60, wants: 20, savings: 20 } },
  { label: "70/20/10", rule: { needs: 70, wants: 20, savings: 10 } },
  { label: "40/30/30", rule: { needs: 40, wants: 30, savings: 30 } },
]

export const sameRule = (a: RuleSplit, b: RuleSplit) => BUDGET_GROUPS.every((g) => a[g] === b[g])

/** Edit the needs/wants/savings spread: pick a preset or type whole percents that add up to 100. */
export function RulePanel() {
  const rule = useBudget((s) => s.settings.rule)
  const setRule = useBudget((s) => s.setRule)
  const [draft, setDraft] = useState<RuleSplit>(rule)
  useEffect(() => setDraft(rule), [rule])

  const total = draft.needs + draft.wants + draft.savings
  const valid = ruleSplitSchema.safeParse(draft).success
  const dirty = !sameRule(draft, rule)

  return (
    <Panel
      tone="emerald"
      title="Budget split"
      description="Target share of income for needs, wants and savings."
      action={
        <>
          <Button variant="ghost" size="sm" disabled={!dirty} onClick={() => setDraft(rule)}>
            Reset
          </Button>
          <Button
            size="sm"
            disabled={!dirty || !valid}
            onClick={() => {
              setRule(draft)
              toast.success(`Budget spread set to ${draft.needs}/${draft.wants}/${draft.savings}`)
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-5">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <PresetButton key={p.label} size="sm" selected={sameRule(p.rule, draft)} onClick={() => setDraft(p.rule)}>
              <span className="num">{p.label}</span>
            </PresetButton>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {BUDGET_GROUPS.map((g) => (
            <div key={g} className="grid gap-1.5">
              <Label htmlFor={`rule-${g}`} className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: GROUP_COLOR[g] }} aria-hidden />
                {GROUP_LABEL[g]}
              </Label>
              <div className="relative">
                <Input
                  id={`rule-${g}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  step={1}
                  className="num pr-8"
                  value={draft[g]}
                  onChange={(e) => {
                    const n = Math.round(Number(e.target.value))
                    setDraft((d) => ({ ...d, [g]: Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0 }))
                  }}
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                  %
                </span>
              </div>
            </div>
          ))}
        </div>
        <SegmentedBar
          height={36}
          ariaLabel="Budget spread preview"
          segments={BUDGET_GROUPS.map((g) => ({
            key: g,
            label: GROUP_LABEL[g],
            value: draft[g],
            color: GROUP_COLOR[g],
            text: `${GROUP_LABEL[g]} ${draft[g]}%`,
            detail: `${draft[g]}%`,
          }))}
        />
        {total !== 100 && (
          <p className="text-sm" style={{ color: "var(--bad)" }}>
            Adds up to {total}%: {total > 100 ? `remove ${total - 100}` : `add ${100 - total}`} points to reach 100%.
          </p>
        )}
      </div>
    </Panel>
  )
}
