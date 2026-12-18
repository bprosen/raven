import { describe, expect, it } from "vitest"
import { addMonths, daysInMonth, formatFullDate, monthDiff, monthProgress, monthRange, weekdayIndex } from "./dates"

describe("dates", () => {
  it("adds months across year boundaries", () => {
    expect(addMonths("2026-11", 2)).toBe("2027-01")
    expect(addMonths("2026-01", -1)).toBe("2025-12")
  })

  it("knows month lengths incl. leap years", () => {
    expect(daysInMonth("2028-02")).toBe(29)
    expect(daysInMonth("2026-02")).toBe(28)
    expect(daysInMonth("2026-12")).toBe(31)
  })

  it("builds ranges oldest first", () => {
    expect(monthRange("2026-02", 3)).toEqual(["2025-12", "2026-01", "2026-02"])
    expect(monthDiff("2025-12", "2026-02")).toBe(2)
  })

  it("computes progress through a month", () => {
    expect(monthProgress("2026-10", "2026-11-15")).toBe(1)
    expect(monthProgress("2026-12", "2026-11-15")).toBe(0)
    expect(monthProgress("2026-11", "2026-11-15")).toBe(0.5)
  })

  it("indexes weekdays Monday-first", () => {
    expect(weekdayIndex("2026-11-09")).toBe(0) // Monday
    expect(weekdayIndex("2026-11-08")).toBe(6) // Sunday
  })
})

describe("formatFullDate", () => {
  it("includes the year", () => {
    expect(formatFullDate("2026-03-01", "en-US")).toBe("Mar 1, 2026")
  })
})
