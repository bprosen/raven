import { type ReactNode, useEffect, useMemo, useState } from "react"
import { flushSync } from "react-dom"
import {
  DEFAULT_THEME,
  isTheme,
  STORAGE_KEY,
  systemQuery,
  type Theme,
  ThemeContext,
  type ThemeContextValue,
} from "@/lib/theme"

function readStored(): Theme {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return isTheme(v) ? v : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

function applyTheme(resolved: "light" | "dark") {
  const root = document.documentElement
  root.classList.toggle("dark", resolved === "dark")
  root.style.colorScheme = resolved
}

/**
 * Swaps the theme in one frame while the browser fades a snapshot of the old
 * one out on top (View Transitions API; styles in index.css). Without the
 * API, or with reduced motion, it's instant.
 *
 * CSS transitions are paused until the swap is done: the page under the fade
 * is live, and hover-style color transitions would otherwise tween each
 * control from the old theme's colors.
 */
function crossfadeTheme(update: () => void) {
  const root = document.documentElement
  root.classList.add("theme-switching")
  const done = () => root.classList.remove("theme-switching")
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  if (reduce || typeof document.startViewTransition !== "function") {
    update()
    // Let the new colors paint before transitions come back.
    requestAnimationFrame(() => requestAnimationFrame(done))
    return
  }
  document.startViewTransition(update).finished.finally(done)
}

/** Class-based theme (`.dark` on <html>), remembered per browser. Night is the default. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => (typeof window === "undefined" ? DEFAULT_THEME : readStored()))
  const [systemDark, setSystemDark] = useState(() => typeof window !== "undefined" && systemQuery().matches)

  useEffect(() => {
    const mq = systemQuery()
    const onChange = () => setSystemDark(mq.matches)
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])

  const resolvedTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme

  // Keeps <html> in step (first render, system changes). Deliberate switches apply it earlier, inside the crossfade.
  useEffect(() => applyTheme(resolvedTheme), [resolvedTheme])

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme: (next) => {
        const resolved = next === "system" ? (systemDark ? "dark" : "light") : next
        const update = () => {
          applyTheme(resolved)
          flushSync(() => setThemeState(next))
        }
        if (resolved === resolvedTheme) update()
        else crossfadeTheme(update)
        try {
          localStorage.setItem(STORAGE_KEY, next)
        } catch {
          // private mode: keep it for this session only
        }
      },
    }),
    [theme, resolvedTheme, systemDark],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
