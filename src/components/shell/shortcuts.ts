import { useNavigate } from "@tanstack/react-router"
import { useEffect } from "react"
import { useBudget } from "@/store/budget-store"
import { useUI } from "@/store/ui-store"

/** True when the user is typing somewhere a shortcut shouldn't fire. */
export const isTyping = (e: KeyboardEvent) => {
  const el = e.target
  return el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

/**
 * Global keyboard shortcuts: ⌘K / Ctrl+K palette, N new transaction,
 * A quick add, [ and ] to step through months.
 */
export function useShortcuts() {
  const setPalette = useUI((s) => s.setPaletteOpen)
  const openTx = useUI((s) => s.openTransaction)
  const shift = useBudget((s) => s.shiftMonth)
  const navigate = useNavigate()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPalette(!useUI.getState().paletteOpen)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e)) return
      if (document.querySelector("[role=dialog]")) return
      if (e.key === "n") {
        e.preventDefault()
        openTx()
      } else if (e.key === "a") {
        e.preventDefault()
        useUI.getState().setQuickAddRequested(true)
        navigate({ to: "/transactions" })
      } else if (e.key === "[") shift(-1)
      else if (e.key === "]") shift(1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [setPalette, openTx, shift, navigate])
}
