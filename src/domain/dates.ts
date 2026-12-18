import type { ISODate, MonthKey } from "./types"

const pad = (n: number) => String(n).padStart(2, "0")

export const toISODate = (d: Date): ISODate => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Parses YYYY-MM-DD as a local date (no UTC shift). */
export function parseISODate(iso: ISODate): Date {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

export const today = (): ISODate => toISODate(new Date())

export const monthOf = (iso: ISODate): MonthKey => iso.slice(0, 7)

export const currentMonth = (): MonthKey => monthOf(today())

export function addMonths(month: MonthKey, delta: number): MonthKey {
  const [y, m] = month.split("-").map(Number)
  const d = new Date(y ?? 1970, (m ?? 1) - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function addDays(iso: ISODate, delta: number): ISODate {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + delta)
  return toISODate(d)
}

export function daysInMonth(month: MonthKey): number {
  const [y, m] = month.split("-").map(Number)
  return new Date(y ?? 1970, m ?? 1, 0).getDate()
}

export const firstDay = (month: MonthKey): ISODate => `${month}-01`
export const lastDay = (month: MonthKey): ISODate => `${month}-${pad(daysInMonth(month))}`

/** Inclusive list of months, oldest first. */
export function monthRange(endMonth: MonthKey, count: number): MonthKey[] {
  return Array.from({ length: count }, (_, i) => addMonths(endMonth, i - count + 1))
}

/** Whole months between two months (b - a). */
export function monthDiff(a: MonthKey, b: MonthKey): number {
  const [ay, am] = a.split("-").map(Number)
  const [by, bm] = b.split("-").map(Number)
  return ((by ?? 0) - (ay ?? 0)) * 12 + ((bm ?? 0) - (am ?? 0))
}

export function formatMonth(month: MonthKey, locale: string, style: "long" | "short" = "long") {
  return parseISODate(firstDay(month)).toLocaleDateString(locale, {
    month: style,
    year: style === "long" ? "numeric" : "2-digit",
  })
}

export function formatDate(iso: ISODate, locale: string) {
  return parseISODate(iso).toLocaleDateString(locale, { month: "short", day: "numeric" })
}

/** A date with its year, e.g. "Mar 1, 2026". */
export function formatFullDate(iso: ISODate, locale: string) {
  return parseISODate(iso).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })
}

/** 0 = Monday … 6 = Sunday */
export const weekdayIndex = (iso: ISODate) => (parseISODate(iso).getDay() + 6) % 7

/**
 * How far through `month` we are as of `asOf`: 1 for past months, 0 for future,
 * fraction of days elapsed for the current month.
 */
export function monthProgress(month: MonthKey, asOf: ISODate): number {
  const asOfMonth = monthOf(asOf)
  if (month < asOfMonth) return 1
  if (month > asOfMonth) return 0
  return Number(asOf.slice(8, 10)) / daysInMonth(month)
}
