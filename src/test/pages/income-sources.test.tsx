import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { useBudget } from "@/store/budget-store"
import { renderApp } from "../render-app"

const newIncome = async (user: Awaited<ReturnType<typeof renderApp>>["user"]) => {
  await user.keyboard("n")
  const dialog = await screen.findByRole("dialog", { name: "New transaction" })
  await user.click(within(dialog).getByRole("radio", { name: "Income" }))
  return dialog
}

describe("Income sources", () => {
  it("fills name, category and usual amount when a saved source is picked", async () => {
    const { user } = await renderApp("/transactions")
    const dialog = await newIncome(user)
    await user.click(within(dialog).getByRole("button", { name: "Acme payroll" }))
    expect(within(dialog).getByLabelText("Source")).toHaveValue("Acme payroll")
    expect(within(dialog).getByLabelText("Amount")).toHaveValue("4000")
    await user.click(within(dialog).getByRole("button", { name: "Add" }))
    await waitFor(() =>
      expect(useBudget.getState().transactions.filter((t) => t.payee === "Acme payroll")).toHaveLength(2),
    )
    expect(useBudget.getState().transactions[0]).toMatchObject({ categoryId: "cat-salary", amount: 4000_00 })
  })

  it("records a typed name with the saved source's spelling", async () => {
    const { user } = await renderApp("/transactions")
    const dialog = await newIncome(user)
    await user.type(within(dialog).getByLabelText("Amount"), "100")
    await user.type(within(dialog).getByLabelText("Source"), "acme PAYROLL")
    expect(within(dialog).queryByText(/as an income source/)).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Add" }))
    await waitFor(() =>
      expect(useBudget.getState().transactions.find((t) => t.amount === 100_00)).toMatchObject({
        payee: "Acme payroll",
        categoryId: "cat-salary",
      }),
    )
  })

  it("saves a new name as a source from the transaction dialog", async () => {
    const { user } = await renderApp("/transactions")
    const dialog = await newIncome(user)
    await user.type(within(dialog).getByLabelText("Amount"), "250")
    await user.type(within(dialog).getByLabelText("Source"), "Tutoring")
    await user.click(within(dialog).getByRole("checkbox", { name: /Save “Tutoring” as an income source/ }))
    await user.click(within(dialog).getByRole("button", { name: "Add" }))
    await waitFor(() =>
      expect(useBudget.getState().sources.find((s) => s.name === "Tutoring")).toMatchObject({
        categoryId: "cat-other-income",
      }),
    )
  })

  it("adds a source on the Groups page and rejects a duplicate name", async () => {
    const { user } = await renderApp("/groups")
    const panel = screen.getByRole("heading", { name: "Income sources" }).closest("section")
    if (!panel) throw new Error("Income sources panel not found")
    await user.click(within(panel).getByRole("button", { name: "Add" }))
    const dialog = await screen.findByRole("dialog", { name: "New income source" })
    await user.type(within(dialog).getByLabelText("Name"), "acme payroll")
    expect(within(dialog).getByText("A source with that name already exists.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Add source" })).toBeDisabled()
    await user.clear(within(dialog).getByLabelText("Name"))
    await user.type(within(dialog).getByLabelText("Name"), "Freelance design")
    await user.type(within(dialog).getByLabelText("Usual amount"), "600")
    await user.click(within(dialog).getByRole("button", { name: "Add source" }))
    expect(await within(panel).findByText("Freelance design")).toBeInTheDocument()
    expect(useBudget.getState().sources.find((s) => s.name === "Freelance design")).toMatchObject({ amount: 600_00 })
  })

  it("renames a source and its past income together", async () => {
    const { user } = await renderApp("/groups")
    await user.click(screen.getByRole("button", { name: "Acme payroll options" }))
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }))
    const dialog = await screen.findByRole("dialog", { name: "Edit income source" })
    await user.clear(within(dialog).getByLabelText("Name"))
    await user.type(within(dialog).getByLabelText("Name"), "Acme Corp")
    expect(within(dialog).getByRole("checkbox", { name: "Also rename 1 past transaction" })).toBeChecked()
    await user.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() => expect(useBudget.getState().sources[0]?.name).toBe("Acme Corp"))
    expect(useBudget.getState().transactions.find((t) => t.id === "t-pay")?.payee).toBe("Acme Corp")
  })

  it("deletes a source but keeps past transactions' names", async () => {
    const { user } = await renderApp("/groups")
    await user.click(screen.getByRole("button", { name: "Acme payroll options" }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))
    await waitFor(() => expect(useBudget.getState().sources).toEqual([]))
    expect(useBudget.getState().transactions.find((t) => t.id === "t-pay")?.payee).toBe("Acme payroll")
  })
})
