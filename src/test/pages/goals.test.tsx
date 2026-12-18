import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { useBudget } from "@/store/budget-store"
import { fixture, renderApp } from "@/test/render-app"

describe("Goals page", () => {
  it("shows each goal's progress", async () => {
    await renderApp("/goals")
    expect(screen.getByRole("heading", { level: 1, name: /goals/i })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Japan trip" })).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "Japan trip progress: 25%" })).toBeInTheDocument()
  })

  it("adds money to a manually tracked goal", async () => {
    const { user } = await renderApp("/goals")
    await user.click(screen.getByRole("button", { name: "Add money" }))
    const dialog = await screen.findByRole("dialog")
    await user.type(within(dialog).getByLabelText("Amount"), "500")
    await user.click(within(dialog).getByRole("button", { name: "Add" }))
    await waitFor(() => expect(useBudget.getState().goals[0]?.saved).toBe(1500_00))
  })

  it("creates a goal", async () => {
    const { user } = await renderApp("/goals")
    await user.click(screen.getByRole("button", { name: "New goal" }))
    const dialog = await screen.findByRole("dialog", { name: "New goal" })
    await user.type(within(dialog).getByLabelText("Name"), "New laptop")
    await user.type(within(dialog).getByLabelText("Target"), "2000")
    await user.click(within(dialog).getByRole("button", { name: "Create goal" }))
    await waitFor(() =>
      expect(useBudget.getState().goals.find((g) => g.name === "New laptop")).toMatchObject({ target: 2000_00 }),
    )
  })

  it("invites you to create one when there are none", async () => {
    await renderApp("/goals", { ...fixture(), goals: [] })
    expect(screen.getByText("No goals yet")).toBeInTheDocument()
  })
})
