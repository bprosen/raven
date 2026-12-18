import type { Cents } from "./types"

export const toCents = (value: number): Cents => Math.round(value * 100)
export const fromCents = (cents: Cents): number => cents / 100

/** Parses user input like "1,234.50", "$12", "12,5" into cents. Returns null if invalid. */
export function parseMoney(input: string): Cents | null {
  const cleaned = input.trim().replace(/[^\d.,-]/g, "")
  if (!cleaned) return null
  let normalized = cleaned
  const lastComma = cleaned.lastIndexOf(",")
  const lastDot = cleaned.lastIndexOf(".")
  if (lastComma > lastDot) {
    // Comma is the decimal separator if it's followed by 1–2 digits ("12,5" / "1.234,50")
    const decimals = cleaned.length - lastComma - 1
    normalized = decimals <= 2 ? cleaned.replace(/\./g, "").replace(",", ".") : cleaned.replace(/,/g, "")
  } else {
    normalized = cleaned.replace(/,/g, "")
  }
  const value = Number(normalized)
  if (!Number.isFinite(value)) return null
  return toCents(value)
}

const formatters = new Map<string, Intl.NumberFormat>()

function formatter(currency: string, locale: string, compact: boolean, cents: boolean) {
  const key = `${currency}|${locale}|${compact}|${cents}`
  let f = formatters.get(key)
  if (!f) {
    f = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: compact ? "compact" : "standard",
      minimumFractionDigits: compact ? 0 : cents ? 2 : 0,
      maximumFractionDigits: compact ? 1 : cents ? 2 : 0,
    })
    formatters.set(key, f)
  }
  return f
}

export interface FormatOptions {
  currency: string
  locale: string
  compact?: boolean
  /** Show cents (default true). */
  cents?: boolean
  signed?: boolean
}

export function formatMoney(amount: Cents, opts: FormatOptions): string {
  const { currency, locale, compact = false, cents = true, signed = false } = opts
  const text = formatter(currency, locale, compact, cents).format(fromCents(amount))
  if (signed && amount > 0) return `+${text}`
  return text
}

export const formatPercent = (ratio: number, digits = 0) => `${(ratio * 100).toFixed(digits)}%`
