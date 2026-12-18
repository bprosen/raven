/**
 * What-if projections: a savings scenario (spending cuts / extra income) and
 * an investment portfolio forecast with compound growth. Pure functions.
 */
import { categoryMap } from "./calc"
import { monthOf } from "./dates"
import type { Category, Cents, MonthKey, Transaction } from "./types"

/* --------------------------------- Savings -------------------------------- */

export interface Baseline {
  income: Cents
  needs: Cents
  wants: Cents
}

export interface Scenario {
  /** Fraction to cut, 0–1. */
  cutNeeds: number
  cutWants: number
  /** Extra monthly income in cents. */
  extraIncome: Cents
}

export const NO_CHANGE: Scenario = { cutNeeds: 0, cutWants: 0, extraIncome: 0 }

export interface SimPoint {
  month: number
  baseline: Cents
  scenario: Cents
}

/** Monthly averages of income, needs and wants over the given months. */
export function baselineFrom(txs: Transaction[], categories: Category[], months: MonthKey[]): Baseline {
  const set = new Set(months)
  const cats = categoryMap(categories)
  const t = { income: 0, needs: 0, wants: 0 }
  for (const tx of txs) {
    if (!set.has(monthOf(tx.date))) continue
    if (tx.type === "income") t.income += tx.amount
    else {
      const g = cats.get(tx.categoryId)?.group ?? "wants"
      if (g !== "savings") t[g] += tx.amount
    }
  }
  const n = Math.max(1, months.length)
  return { income: Math.round(t.income / n), needs: Math.round(t.needs / n), wants: Math.round(t.wants / n) }
}

/** Monthly surplus (income not consumed) under a scenario. */
export const surplus = (b: Baseline, s: Scenario = NO_CHANGE): Cents =>
  Math.round(b.income + s.extraIncome - b.needs * (1 - s.cutNeeds) - b.wants * (1 - s.cutWants))

/** Monthly rate equivalent to an annual rate, compounded monthly. */
export const monthlyRate = (annual: number) => (1 + annual) ** (1 / 12) - 1

/**
 * Savings balance month by month, as you are vs with the scenario.
 * Each month's surplus is added at month end; `apy` earns interest on the balance.
 * A negative surplus draws the balance down (it can go below zero).
 */
export function simulate(
  b: Baseline,
  s: Scenario,
  months: number,
  opts: { start?: Cents; apy?: number } = {},
): SimPoint[] {
  const { start = 0, apy = 0 } = opts
  const r = monthlyRate(apy)
  const base = surplus(b)
  const next = surplus(b, s)
  const points: SimPoint[] = [{ month: 0, baseline: start, scenario: start }]
  let a = start
  let c = start
  for (let m = 1; m <= months; m++) {
    a = a * (1 + r) + base
    c = c * (1 + r) + next
    points.push({ month: m, baseline: Math.round(a), scenario: Math.round(c) })
  }
  return points
}

/* -------------------------------- Portfolio ------------------------------- */

export interface PortfolioInput {
  start: Cents
  monthly: Cents
  /** Expected annual return, e.g. 0.07. */
  annualReturn: number
  years: number
  /** Raise contributions by this fraction each year, e.g. 0.03. */
  contributionGrowth?: number
  /** Report in today's money by discounting this annual inflation rate. */
  inflation?: number
  /** ± spread on the annual return for the likely range, e.g. 0.02. */
  spread?: number
}

export interface PortfolioPoint {
  month: number
  /** Expected balance. */
  balance: Cents
  /** Likely range from return ± spread: [low, high]. */
  range: [Cents, Cents]
  /** Total paid in so far (start + contributions). */
  contributed: Cents
}

function grow(input: PortfolioInput, annualReturn: number): { balance: number[]; contributed: number[] } {
  const r = monthlyRate(annualReturn)
  const g = input.contributionGrowth ?? 0
  let bal = input.start
  let paid = input.start
  const balance = [bal]
  const contributed = [paid]
  for (let m = 1; m <= input.years * 12; m++) {
    const deposit = input.monthly * (1 + g) ** Math.floor((m - 1) / 12)
    bal = bal * (1 + r) + deposit
    paid += deposit
    balance.push(bal)
    contributed.push(paid)
  }
  return { balance, contributed }
}

export function projectPortfolio(input: PortfolioInput): PortfolioPoint[] {
  const spread = input.spread ?? 0.02
  const mid = grow(input, input.annualReturn)
  const low = grow(input, Math.max(-0.99, input.annualReturn - spread))
  const high = grow(input, input.annualReturn + spread)
  const real = (v: number, m: number) => Math.round(v / (1 + (input.inflation ?? 0)) ** (m / 12))
  return mid.balance.map((b, m) => ({
    month: m,
    balance: real(b, m),
    range: [real(low.balance[m] ?? 0, m), real(high.balance[m] ?? 0, m)],
    contributed: real(mid.contributed[m] ?? 0, m),
  }))
}

/** First month the expected balance reaches each target (null if never within the horizon). */
export function milestones(points: PortfolioPoint[], targets: Cents[]) {
  return targets.map((target) => ({ target, month: points.find((p) => p.balance >= target)?.month ?? null }))
}

/** Savings categories that look like investing (by name). Used to prefill contributions. */
export const isInvestingCategory = (c: Category) =>
  c.type === "expense" && c.group === "savings" && /invest|retire|401k|ira|brokerage|stock|index|pension/i.test(c.name)

/** All-time total and recent monthly average transferred into investing categories. */
export function investingHistory(txs: Transaction[], categories: Category[], months: MonthKey[]) {
  const ids = new Set(categories.filter(isInvestingCategory).map((c) => c.id))
  const recent = new Set(months)
  let total = 0
  let window = 0
  for (const t of txs) {
    if (t.type !== "expense" || !ids.has(t.categoryId)) continue
    total += t.amount
    if (recent.has(monthOf(t.date))) window += t.amount
  }
  return { total, monthly: Math.round(window / Math.max(1, months.length)) }
}
