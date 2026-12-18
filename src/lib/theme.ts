/**
 * Theme state shared by the provider (components/theme-provider.tsx) and its
 * consumers. Kept apart from the provider so editing the provider in dev
 * hot-swaps it without recreating the context.
 */
import { createContext, useContext } from "react"

export type Theme = "light" | "dark" | "system"

export interface ThemeContextValue {
  theme: Theme
  resolvedTheme: "light" | "dark"
  setTheme: (theme: Theme) => void
}

export const STORAGE_KEY = "raven-theme"
export const DEFAULT_THEME: Theme = "dark"
export const ThemeContext = createContext<ThemeContextValue | null>(null)

export const isTheme = (v: unknown): v is Theme => v === "light" || v === "dark" || v === "system"
export const systemQuery = () => window.matchMedia("(prefers-color-scheme: dark)")

/**
 * Runs in <head> before first paint so the page never flashes the wrong theme.
 * Kept tiny and dependency-free; mirrors the provider's resolution logic.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem("${STORAGE_KEY}")||"${DEFAULT_THEME}";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.style.colorScheme=d?"dark":"light"}catch(e){document.documentElement.classList.add("dark")}})()`

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error("useTheme must be used within <ThemeProvider>")
  return ctx
}
