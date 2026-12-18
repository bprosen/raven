import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { useTheme } from "@/lib/theme"
import { ThemeProvider } from "./theme-provider"

function Toggle() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <button type="button" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      {resolvedTheme}
    </button>
  )
}

const renderToggle = () =>
  render(
    <ThemeProvider>
      <Toggle />
    </ThemeProvider>,
  )

/** A fake View Transitions API that runs the update straight away. */
function fakeViewTransitions() {
  const start = vi.fn((update: () => void) => {
    update()
    return { ready: Promise.resolve(), finished: Promise.resolve(), updateCallbackDone: Promise.resolve() }
  })
  Object.assign(document, { startViewTransition: start })
  return { start }
}

const reducedMotion = (reduce: boolean) =>
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: reduce && query.includes("reduced-motion"),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList, // Safe: the provider only reads `matches` and (un)subscribes.
  )

describe("ThemeProvider", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, "startViewTransition")
    localStorage.clear()
  })

  it("starts in Night", () => {
    renderToggle()
    expect(document.documentElement).toHaveClass("dark")
    expect(screen.getByRole("button")).toHaveTextContent("dark")
  })

  it("switches the whole page in one step inside a crossfade", async () => {
    reducedMotion(false)
    const { start } = fakeViewTransitions()
    renderToggle()
    await userEvent.click(screen.getByRole("button"))
    await act(() => Promise.resolve())

    expect(start).toHaveBeenCalledOnce()
    // Transitions are paused only for the switch itself.
    expect(document.documentElement).not.toHaveClass("theme-switching")
    expect(document.documentElement).not.toHaveClass("dark")
    expect(screen.getByRole("button")).toHaveTextContent("light")
    expect(localStorage.getItem("raven-theme")).toBe("light")
  })

  it("pauses CSS transitions while the theme swaps", async () => {
    reducedMotion(false)
    let duringSwap = false
    const start = vi.fn((update: () => void) => {
      update()
      duringSwap = document.documentElement.classList.contains("theme-switching")
      return { ready: Promise.resolve(), finished: Promise.resolve(), updateCallbackDone: Promise.resolve() }
    })
    Object.assign(document, { startViewTransition: start })
    renderToggle()
    await userEvent.click(screen.getByRole("button"))
    await act(() => Promise.resolve())
    expect(duringSwap).toBe(true)
    expect(document.documentElement).not.toHaveClass("theme-switching")
  })

  it("switches instantly with reduced motion", async () => {
    reducedMotion(true)
    const { start } = fakeViewTransitions()
    renderToggle()
    await userEvent.click(screen.getByRole("button"))
    expect(start).not.toHaveBeenCalled()
    expect(document.documentElement).not.toHaveClass("dark")
  })

  it("switches instantly where the browser has no view transitions", async () => {
    reducedMotion(false)
    renderToggle()
    await userEvent.click(screen.getByRole("button"))
    expect(document.documentElement).not.toHaveClass("dark")
  })
})
