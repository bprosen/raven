import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import type { BudgetData } from "@/domain/types"
import { useBudget } from "@/store/budget-store"
import { useUI } from "@/store/ui-store"
import { fixture, renderApp } from "@/test/render-app"

const withChecking = (): BudgetData => ({
  ...fixture(),
  accounts: [{ id: "a-chk", name: "Checking", kind: "checking", openingBalance: 0, openedOn: "2020-01-01" }],
})

async function openNew(user: Awaited<ReturnType<typeof renderApp>>["user"]) {
  await user.keyboard("n")
  return screen.findByRole("dialog", { name: "New transaction" })
}

describe("Transaction dialog", () => {
  it("suggests the category you used before for a payee", async () => {
    const { user } = await renderApp("/transactions")
    const dialog = await openNew(user)
    await user.type(within(dialog).getByLabelText("Amount"), "12")
    await user.type(within(dialog).getByLabelText("Payee"), "corner market")
    expect(within(dialog).getByText("From your past transactions with this payee.")).toBeInTheDocument()
    expect(within(dialog).getByLabelText("Category")).toHaveTextContent("Groceries")
    await user.click(within(dialog).getByRole("button", { name: "Add" }))
    await waitFor(() =>
      expect(useBudget.getState().transactions.find((t) => t.amount === 12_00)).toMatchObject({
        categoryId: "cat-groceries",
      }),
    )
  })

  it("leaves a category you picked yourself alone", async () => {
    const { user } = await renderApp("/transactions")
    const dialog = await openNew(user)
    await user.click(within(dialog).getByLabelText("Category"))
    await user.click(await screen.findByRole("option", { name: /Dining out/ }))
    await user.type(within(dialog).getByLabelText("Payee"), "Corner market")
    expect(within(dialog).getByLabelText("Category")).toHaveTextContent("Dining out")
    expect(within(dialog).queryByText("From your past transactions with this payee.")).not.toBeInTheDocument()
  })

  it("splits one payment across categories and won't save until the parts add up", async () => {
    const { user } = await renderApp("/transactions")
    const dialog = await openNew(user)
    await user.type(within(dialog).getByLabelText("Amount"), "100")
    await user.type(within(dialog).getByLabelText("Payee"), "Superstore")
    await user.click(within(dialog).getByRole("button", { name: "Split" }))
    expect(within(dialog).getByText("Each part needs an amount")).toBeInTheDocument()

    await user.click(within(dialog).getByLabelText("Part 1 category"))
    await user.click(await screen.findByRole("option", { name: /Groceries/ }))
    const first = within(dialog).getByLabelText("Part 1 amount")
    await user.clear(first)
    await user.type(first, "70")
    await user.click(within(dialog).getByLabelText("Part 2 category"))
    await user.click(await screen.findByRole("option", { name: /Shopping/ }))
    const second = within(dialog).getByLabelText("Part 2 amount")
    await user.type(second, "20")
    await user.tab()
    expect(within(dialog).getByText("$10.00 left to assign")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Add" })).toBeDisabled()

    await user.clear(second)
    await user.type(second, "30")
    await user.tab()
    expect(within(dialog).getByText("Parts add up to the total")).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Add" }))

    await waitFor(() =>
      expect(useBudget.getState().transactions.filter((t) => t.payee === "Superstore")).toHaveLength(2),
    )
    const parts = useBudget.getState().transactions.filter((t) => t.payee === "Superstore")
    expect(parts.map((p) => [p.categoryId, p.amount]).sort()).toEqual([
      ["cat-groceries", 70_00],
      ["cat-shopping", 30_00],
    ])
    expect(new Set(parts.map((p) => p.splitId)).size).toBe(1)
  })

  it("edits a split as one purchase and can turn it back into a single transaction", async () => {
    const data = fixture()
    data.transactions.push(
      {
        id: "p1",
        date: "2026-11-02",
        amount: 60_00,
        type: "expense",
        categoryId: "cat-groceries",
        payee: "Superstore",
        tags: [],
        splitId: "s-1",
      },
      {
        id: "p2",
        date: "2026-11-02",
        amount: 40_00,
        type: "expense",
        categoryId: "cat-shopping",
        payee: "Superstore",
        tags: [],
        splitId: "s-1",
      },
    )
    const { user } = await renderApp("/transactions?scope=all", data)
    useUI.getState().openTransaction(data.transactions.find((t) => t.id === "p2"))
    const dialog = await screen.findByRole("dialog", { name: "Edit transaction" })
    expect(within(dialog).getByLabelText("Total")).toHaveValue("100")
    expect(within(dialog).getByLabelText("Part 2 amount")).toHaveValue("40")

    await user.click(within(dialog).getByRole("button", { name: "Don't split" }))
    await user.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(useBudget.getState().transactions.filter((t) => t.payee === "Superstore")).toHaveLength(1),
    )
    expect(useBudget.getState().transactions.find((t) => t.payee === "Superstore")).toMatchObject({
      amount: 100_00,
      categoryId: "cat-groceries",
    })
    expect(useBudget.getState().transactions.find((t) => t.payee === "Superstore")).not.toHaveProperty("splitId")
  })

  it("deletes every part of a split together, with undo", async () => {
    const data = fixture()
    data.transactions.push(
      {
        id: "p1",
        date: "2026-11-02",
        amount: 60_00,
        type: "expense",
        categoryId: "cat-groceries",
        payee: "Superstore",
        tags: [],
        splitId: "s-1",
      },
      {
        id: "p2",
        date: "2026-11-02",
        amount: 40_00,
        type: "expense",
        categoryId: "cat-shopping",
        payee: "Superstore",
        tags: [],
        splitId: "s-1",
      },
    )
    const { user } = await renderApp("/transactions?scope=all", data)
    useUI.getState().openTransaction(data.transactions.find((t) => t.id === "p1"))
    const dialog = await screen.findByRole("dialog", { name: "Edit transaction" })
    await user.click(within(dialog).getByRole("button", { name: "Delete" }))
    await waitFor(() => expect(useBudget.getState().transactions.some((t) => t.splitId === "s-1")).toBe(false))
    await user.click(await screen.findByRole("button", { name: "Undo" }))
    await waitFor(() => expect(useBudget.getState().transactions.filter((t) => t.splitId === "s-1")).toHaveLength(2))
  })

  it("records the account and offers it again next time", async () => {
    const { user } = await renderApp("/transactions", withChecking())
    let dialog = await openNew(user)
    await user.type(within(dialog).getByLabelText("Amount"), "5")
    await user.click(within(dialog).getByLabelText("Account"))
    await user.click(await screen.findByRole("option", { name: "Checking" }))
    await user.click(within(dialog).getByRole("button", { name: "Add" }))
    await waitFor(() =>
      expect(useBudget.getState().transactions.find((t) => t.amount === 5_00)?.accountId).toBe("a-chk"),
    )

    dialog = await openNew(user)
    expect(within(dialog).getByLabelText("Account")).toHaveTextContent("Checking")
  })

  it("hides the account picker until you have an account", async () => {
    const { user } = await renderApp("/transactions")
    const dialog = await openNew(user)
    expect(within(dialog).queryByLabelText("Account")).not.toBeInTheDocument()
  })
})
