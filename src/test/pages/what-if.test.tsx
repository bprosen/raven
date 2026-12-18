import { fireEvent, screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { renderApp } from "@/test/render-app"

describe("What if page", () => {
  it("shows both scenarios", async () => {
    await renderApp("/what-if")
    expect(screen.getByRole("heading", { level: 1, name: /what if/i })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Savings what-if" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Investment portfolio forecast" })).toBeInTheDocument()
  })

  it("keeps the history range in the URL", async () => {
    const { user, router } = await renderApp("/what-if")
    await user.click(screen.getByRole("radio", { name: "3 mo" }))
    await waitFor(() => expect(router.state.location.search).toMatchObject({ range: 3 }))
  })

  it("updates the cut amount when the wants slider moves", async () => {
    await renderApp("/what-if")
    const slider = screen.getByLabelText("Cut wants by")
    fireEvent.change(slider, { target: { value: "0.3" } })
    expect(screen.getByText("30%")).toBeInTheDocument()
  })
  it("doesn't light up a return preset while the slider is dragged through it", async () => {
    await renderApp("/what-if")
    const slider = screen.getByLabelText("Expected annual return")
    const growth = screen.getByRole("button", { name: "Growth 8%" })
    fireEvent.pointerDown(slider)
    fireEvent.change(slider, { target: { value: "0.08" } })
    expect(growth).toHaveAttribute("aria-pressed", "false")
    fireEvent.pointerUp(window)
    expect(growth).toHaveAttribute("aria-pressed", "true")
  })

  it("marks a preset once it's picked", async () => {
    const { user } = await renderApp("/what-if")
    await user.click(screen.getByRole("button", { name: "Cautious 4%" }))
    expect(screen.getByRole("button", { name: "Cautious 4%" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "Balanced 6%" })).toHaveAttribute("aria-pressed", "false")
    expect(screen.getByText("4%")).toBeInTheDocument()
  })
})
