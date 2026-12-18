import type { CSSProperties } from "react"

/** Inline style that sets CSS custom properties, typed without casts at call sites. */
export function cssVars(vars: Record<`--${string}`, string>): CSSProperties {
  // Safe: React passes custom properties through untouched; CSSProperties just doesn't list them.
  return vars as CSSProperties
}
