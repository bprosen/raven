import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { useBudget } from "@/store/budget-store"
import { renderApp } from "@/test/render-app"

const ledger = () => screen.getByRole("heading", { level: 1, name: /transactions/i })

describe("Transactions page", () => {
  it("lists this month's transactions with totals", async () => {
    await renderApp("/transactions")
    expect(ledger()).toBeInTheDocument()
    expect(screen.getByText("Sushi bar")).toBeInTheDocument()
    expect(screen.getByText("Acme payroll")).toBeInTheDocument()
    expect(screen.getByText("Net · 4 transactions")).toBeInTheDocument()
    expect(screen.getByText("−$42.50")).toBeInTheDocument()
    expect(screen.getByText("+$4,000.00")).toBeInTheDocument()
  })

  it("filters by search text from the URL", async () => {
    await renderApp("/transactions?q=sushi")
    expect(screen.getByText("Sushi bar")).toBeInTheDocument()
    expect(screen.queryByText("Landlord")).not.toBeInTheDocument()
    expect(screen.getByText("Net · 1 transactions")).toBeInTheDocument()
  })

  it("filters to income and writes the filter to the URL", async () => {
    const { user, router } = await renderApp("/transactions")
    await user.click(screen.getByRole("radio", { name: "In" }))
    await waitFor(() => expect(screen.queryByText("Sushi bar")).not.toBeInTheDocument())
    expect(screen.getByText("Acme payroll")).toBeInTheDocument()
    expect(router.state.location.search).toMatchObject({ type: "income" })
  })

  it("shows an empty state with a way to clear filters", async () => {
    const { user } = await renderApp("/transactions?q=nothing-matches")
    expect(screen.getByText("No transactions match these filters.")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(await screen.findByText("Sushi bar")).toBeInTheDocument()
  })

  it("deletes selected rows from the bulk bar", async () => {
    const { user } = await renderApp("/transactions")
    await user.click(screen.getByRole("checkbox", { name: "Select Sushi bar" }))
    const bar = await screen.findByRole("toolbar", { name: "Selected transactions" })
    expect(within(bar).getByText("1")).toBeInTheDocument()
    await user.click(within(bar).getByRole("button", { name: /delete/i }))
    await waitFor(() => expect(screen.queryByText("Sushi bar")).not.toBeInTheDocument())
    expect(useBudget.getState().transactions.some((t) => t.id === "t-sushi")).toBe(false)
    expect(await screen.findByText("Deleted 1 transaction")).toBeInTheDocument()
  })

  it("opens a transaction for editing", async () => {
    const { user } = await renderApp("/transactions")
    await user.click(screen.getByRole("button", { name: /Sushi bar/ }))
    const dialog = await screen.findByRole("dialog", { name: "Edit transaction" })
    expect(within(dialog).getByLabelText("Payee")).toHaveValue("Sushi bar")
    expect(within(dialog).getByLabelText("Note")).toHaveValue("team lunch")
  })
})
