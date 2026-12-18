import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { useBudget } from "@/store/budget-store"
import { renderApp } from "@/test/render-app"

describe("Recurring page", () => {
  it("lists rules with their monthly cost", async () => {
    await renderApp("/recurring")
    expect(screen.getByRole("heading", { level: 1, name: /recurring/i })).toBeInTheDocument()
    expect(screen.getAllByText("Gym membership").length).toBeGreaterThan(0)
    expect(screen.getByText("−$39.00")).toBeInTheDocument()
    expect(screen.getByText("1 schedules")).toBeInTheDocument()
  })

  it("pauses a rule from its switch", async () => {
    const { user } = await renderApp("/recurring")
    await user.click(screen.getByRole("switch", { name: "Pause Gym membership" }))
    await waitFor(() => expect(useBudget.getState().recurring[0]?.active).toBe(false))
    expect(screen.getByRole("switch", { name: "Resume Gym membership" })).toBeInTheDocument()
  })

  it("adds a new rule", async () => {
    const { user } = await renderApp("/recurring")
    await user.click(screen.getByRole("button", { name: "New rule" }))
    const dialog = await screen.findByRole("dialog", { name: "New recurring rule" })
    await user.type(within(dialog).getByLabelText("Name"), "Streaming")
    await user.type(within(dialog).getByLabelText("Amount"), "12")
    await user.click(within(dialog).getByRole("button", { name: "Add rule" }))
    await waitFor(() =>
      expect(useBudget.getState().recurring.find((r) => r.name === "Streaming")).toMatchObject({
        amount: 12_00,
        frequency: "monthly",
        active: true,
      }),
    )
  })

  it("has nothing to post when no occurrences are due", async () => {
    await renderApp("/recurring")
    expect(screen.getByRole("button", { name: /All posted/ })).toBeDisabled()
  })
})
