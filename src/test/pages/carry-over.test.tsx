import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { addMonths, currentMonth } from "@/domain/dates"
import { useBudget } from "@/store/budget-store"
import { fixture, renderApp } from "@/test/render-app"

describe("Budget carry-over", () => {
  it("turns on from the Groups page, starting with the month on screen", async () => {
    const { user } = await renderApp("/groups")
    await user.click(screen.getByRole("button", { name: "Dining out options" }))
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }))
    const dialog = await screen.findByRole("dialog", { name: "Edit category" })
    await user.click(within(dialog).getByRole("checkbox", { name: /Carry leftover budget/ }))
    await user.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(useBudget.getState().categories.find((c) => c.id === "cat-dining")?.rolloverFrom).toBe(currentMonth()),
    )
  })

  it("shows last month's leftover on the Budget page and adds it to what's left", async () => {
    const data = fixture()
    const last = addMonths(currentMonth(), -1)
    data.categories = data.categories.map((c) => (c.id === "cat-dining" ? { ...c, rolloverFrom: last } : c))
    // Dining's default budget is $280; nothing was spent last month, so it all carries in.
    await renderApp("/budget", data)
    expect(screen.getByText("+$280 carried in")).toBeInTheDocument()
    const row = useBudget.getState().categories.find((c) => c.id === "cat-dining")
    expect(row?.rolloverFrom).toBe(last)
  })
})
