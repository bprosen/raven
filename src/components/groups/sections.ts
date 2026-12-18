import { BUDGET_GROUPS, type BudgetGroup } from "@/domain/types"
import { cssVars } from "@/lib/css"
import { GROUP_COLOR, GROUP_LABEL } from "@/lib/labels"

export type Section = BudgetGroup | "income"
export const SECTIONS: Section[] = ["income", ...BUDGET_GROUPS]
export const SECTION_LABEL = (s: Section) => (s === "income" ? "Income" : GROUP_LABEL[s])
export const SECTION_COLOR = (s: Section) => (s === "income" ? "var(--income)" : GROUP_COLOR[s])
export const toneStyle = (s: Section) => cssVars({ "--tone": SECTION_COLOR(s) })
export interface Stats {
  spent: Map<string, number>
  count: Map<string, number>
  averages: Map<string, number>
}
