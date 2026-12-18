import { describe, expect, it } from "vitest"
import { DEFAULT_CATEGORY_ICON, ICONS, isIconKey, toIconKey } from "./icons"

describe("icons", () => {
  it("has no duplicate keys", () => {
    expect(new Set(ICONS).size).toBe(ICONS.length)
  })

  it("recognizes known keys only", () => {
    expect(isIconKey("home")).toBe(true)
    expect(isIconKey("🏠")).toBe(false)
    expect(isIconKey("")).toBe(false)
  })

  it("falls back for stored values it doesn't know", () => {
    expect(toIconKey("cart", DEFAULT_CATEGORY_ICON)).toBe("cart")
    expect(toIconKey("🐶", DEFAULT_CATEGORY_ICON)).toBe("tag")
    expect(toIconKey("rocket", "target")).toBe("target")
  })
})
