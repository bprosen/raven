import type { BudgetGroup } from "@/domain/types"

export const GROUP_LABEL: Record<BudgetGroup, string> = {
  needs: "Needs",
  wants: "Wants",
  savings: "Savings & debt",
}

export const GROUP_HINT: Record<BudgetGroup, string> = {
  needs: "Essentials you can't skip: housing, food, utilities, transport.",
  wants: "Lifestyle choices: dining out, entertainment, shopping.",
  savings: "Paying your future self: savings, investing, extra debt payments.",
}

/** CSS color tokens; validated categorical slots (see index.css). */
export const GROUP_COLOR: Record<BudgetGroup, string> = {
  needs: "var(--needs)",
  wants: "var(--wants)",
  savings: "var(--savings)",
}
