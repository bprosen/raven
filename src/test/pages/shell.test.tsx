import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { addMonths, currentMonth, formatMonth } from "@/domain/dates"
import { useBudget } from "@/store/budget-store"
import { renderApp } from "@/test/render-app"

describe("App shell", () => {
  it("navigates from the sidebar", async () => {
    const { user } = await renderApp("/")
    const nav = screen.getAllByRole("navigation", { name: "Main" })[0] as HTMLElement
    await user.click(within(nav).getByRole("link", { name: "Budget" }))
    expect(await screen.findByRole("heading", { level: 1, name: /budget/i })).toBeInTheDocument()
  })

  it("adds a transaction with the N shortcut", async () => {
    const { user } = await renderApp("/transactions")
    await user.keyboard("n")
    const dialog = await screen.findByRole("dialog", { name: "New transaction" })
    await user.type(within(dialog).getByLabelText("Amount"), "18.25")
    await user.type(within(dialog).getByLabelText("Payee"), "Bakery")
    await user.click(within(dialog).getByRole("button", { name: "Add" }))
    expect(await screen.findByText("Bakery")).toBeInTheDocument()
    expect(useBudget.getState().transactions.find((t) => t.payee === "Bakery")).toMatchObject({
      amount: 18_25,
      type: "expense",
      categoryId: "cat-misc",
    })
  })

  it("finds a transaction from the command palette", async () => {
    const { user } = await renderApp("/")
    await user.keyboard("{Meta>}k{/Meta}")
    const palette = await screen.findByRole("dialog", { name: "Command palette" })
    await user.type(within(palette).getByRole("combobox"), "sushi")
    await user.click(await within(palette).findByRole("option", { name: /Sushi bar/ }))
    expect(await screen.findByRole("dialog", { name: "Edit transaction" })).toBeInTheDocument()
  })

  it("steps between months", async () => {
    const { user } = await renderApp("/")
    await user.click(screen.getByRole("button", { name: "Previous month" }))
    const prev = addMonths(currentMonth(), -1)
    await waitFor(() => expect(useBudget.getState().month).toBe(prev))
    expect(screen.getAllByText(formatMonth(prev, "en-US")).length).toBeGreaterThan(0)
    await user.click(screen.getByRole("button", { name: "Today" }))
    await waitFor(() => expect(useBudget.getState().month).toBe(currentMonth()))
  })

  it("shows a not-found page for unknown URLs", async () => {
    await renderApp("/nowhere")
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument()
  })
})
