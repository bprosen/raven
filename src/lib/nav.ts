import {
  ArrowLeftRight,
  FlaskConical,
  Goal,
  Landmark,
  Layers,
  LayoutDashboard,
  type LucideIcon,
  PiggyBank,
  Repeat,
  Settings,
} from "lucide-react"
import type { GoalColor } from "@/domain/types"

/** Decorative accent; same palette as goal colors. */
export type Tone = GoalColor

export type NavPath =
  | "/"
  | "/transactions"
  | "/accounts"
  | "/budget"
  | "/groups"
  | "/recurring"
  | "/goals"
  | "/what-if"
  | "/settings"

export interface NavItem {
  to: NavPath
  label: string
  /** One-line purpose, shown in the command palette. */
  hint: string
  icon: LucideIcon
  tone: Tone
}

export const NAV: NavItem[] = [
  { to: "/", label: "Overview", hint: "This month at a glance", icon: LayoutDashboard, tone: "violet" },
  { to: "/transactions", label: "Transactions", hint: "Every dollar in and out", icon: ArrowLeftRight, tone: "sky" },
  { to: "/accounts", label: "Accounts", hint: "Balances and net worth", icon: Landmark, tone: "teal" },
  { to: "/budget", label: "Budget", hint: "Give every dollar a job", icon: PiggyBank, tone: "emerald" },
  { to: "/groups", label: "Groups", hint: "Categories by needs, wants, savings", icon: Layers, tone: "teal" },
  { to: "/recurring", label: "Recurring", hint: "Bills, subscriptions, paychecks", icon: Repeat, tone: "amber" },
  { to: "/goals", label: "Goals", hint: "Savings targets and funds", icon: Goal, tone: "rose" },
  { to: "/what-if", label: "What if", hint: "Scenarios and forecasts", icon: FlaskConical, tone: "violet" },
]

export const SETTINGS_NAV: NavItem = {
  to: "/settings",
  label: "Settings",
  hint: "Theme, budget spread, data",
  icon: Settings,
  tone: "sky",
}

export const ALL_NAV = [...NAV, SETTINGS_NAV]

/** The nav item for a pathname (exact match; "/" only matches itself). */
export const navFor = (pathname: string) => ALL_NAV.find((n) => n.to === pathname) ?? NAV[0]
