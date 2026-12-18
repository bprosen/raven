import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { useBudget } from "@/store/budget-store"
import { renderApp } from "@/test/render-app"

describe("Groups page", () => {
  it("summarizes each bucket", async () => {
    await renderApp("/groups")
    expect(screen.getByRole("heading", { level: 1, name: /groups/i })).toBeInTheDocument()
    // Needs defaults add up to 2,675; wants to 905; savings to 950
    expect(screen.getAllByText("$2,675").length).toBeGreaterThan(0)
    expect(screen.getAllByText("$905").length).toBeGreaterThan(0)
    expect(screen.getAllByText("$950").length).toBeGreaterThan(0)
  })

  it("creates a category in the chosen group", async () => {
    const { user } = await renderApp("/groups")
    await user.click(screen.getByRole("button", { name: "New category" }))
    const dialog = await screen.findByRole("dialog", { name: "New category" })
    await user.type(within(dialog).getByLabelText("Name"), "Pets")
    await user.click(within(dialog).getByRole("button", { name: /Wants/ }))
    await user.click(within(dialog).getByRole("button", { name: "Pet" }))
    expect(within(dialog).getByRole("button", { name: "Pet" })).toHaveAttribute("aria-pressed", "true")
    await user.click(within(dialog).getByRole("button", { name: "Add category" }))
    await waitFor(() =>
      expect(useBudget.getState().categories.find((c) => c.name === "Pets")).toMatchObject({
        group: "wants",
        icon: "paw",
      }),
    )
  })

  it("rejects a duplicate category name", async () => {
    const { user } = await renderApp("/groups")
    await user.click(screen.getByRole("button", { name: "New category" }))
    const dialog = await screen.findByRole("dialog", { name: "New category" })
    await user.type(within(dialog).getByLabelText("Name"), "rent")
    expect(within(dialog).getByText("A category with that name already exists.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Add category" })).toBeDisabled()
  })

  it("archives and restores a category", async () => {
    const { user } = await renderApp("/groups")
    await user.click(screen.getByRole("button", { name: "Dining out options" }))
    await user.click(await screen.findByRole("menuitem", { name: "Archive" }))
    await waitFor(() => expect(useBudget.getState().categories.find((c) => c.id === "cat-dining")?.archived).toBe(true))
    await user.click(await screen.findByRole("button", { name: /Dining out/ }))
    await waitFor(() =>
      expect(useBudget.getState().categories.find((c) => c.id === "cat-dining")?.archived).toBeUndefined(),
    )
  })

  it("locks archiving for the catch-all categories", async () => {
    const { user } = await renderApp("/groups")
    await user.click(screen.getByRole("button", { name: "Miscellaneous options" }))
    expect(await screen.findByRole("menuitem", { name: /locked/ })).toHaveAttribute("aria-disabled", "true")
  })
})
