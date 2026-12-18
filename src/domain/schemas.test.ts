import { describe, expect, it } from "vitest"
import { ruleSplitSchema } from "./schemas"

describe("budget spread validation", () => {
  it("accepts whole percents that add up to 100", () => {
    expect(ruleSplitSchema.safeParse({ needs: 60, wants: 25, savings: 15 }).success).toBe(true)
  })

  it("rejects spreads that don't add up to 100 or use fractions", () => {
    expect(ruleSplitSchema.safeParse({ needs: 60, wants: 30, savings: 20 }).success).toBe(false)
    expect(ruleSplitSchema.safeParse({ needs: 50.5, wants: 29.5, savings: 20 }).success).toBe(false)
  })
})
