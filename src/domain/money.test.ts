import { describe, expect, it } from "vitest"
import { formatMoney, parseMoney, toCents } from "./money"

describe("parseMoney", () => {
  it.each([
    ["12", 1200],
    ["12.5", 1250],
    ["$1,234.56", 123456],
    ["1.234,56", 123456],
    ["12,5", 1250],
    ["-40", -4000],
    ["+2,400", 240000],
  ])("parses %s", (input, expected) => {
    expect(parseMoney(input)).toBe(expected)
  })

  it("rejects garbage", () => {
    expect(parseMoney("")).toBeNull()
    expect(parseMoney("abc")).toBeNull()
  })
})

describe("formatMoney", () => {
  it("formats cents with currency", () => {
    expect(formatMoney(123456, { currency: "USD", locale: "en-US" })).toBe("$1,234.56")
    expect(formatMoney(123456, { currency: "USD", locale: "en-US", cents: false })).toBe("$1,235")
    expect(formatMoney(5000, { currency: "USD", locale: "en-US", signed: true })).toBe("+$50.00")
  })

  it("avoids float drift via integer cents", () => {
    expect(toCents(0.1) + toCents(0.2)).toBe(toCents(0.3))
  })
})
