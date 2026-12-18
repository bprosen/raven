import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { today } from "@/domain/dates"
import type { BudgetData } from "@/domain/types"
import { useBudget } from "@/store/budget-store"
import { fixture, renderApp } from "@/test/render-app"

/** The fixture with a checking account (paycheck and rent go through it) and a card. */
function withAccounts(): BudgetData {
  const data = fixture()
  const start = `${today().slice(0, 7)}-01`
  return {
    ...data,
    accounts: [
      { id: "a-chk", name: "Checking", kind: "checking", openingBalance: 1000_00, openedOn: start },
      { id: "a-card", name: "Card", kind: "credit", openingBalance: -100_00, openedOn: start },
    ],
    transactions: data.transactions.map((t) =>
      t.id === "t-pay" || t.id === "t-rent"
        ? { ...t, accountId: "a-chk" }
        : t.id === "t-sushi"
          ? { ...t, accountId: "a-card" }
          : t,
    ),
  }
}

describe("Accounts page", () => {
  it("invites you to add an account when there are none", async () => {
    const { user } = await renderApp("/accounts")
    await user.click(screen.getByRole("button", { name: "Add your first account" }))
    const dialog = await screen.findByRole("dialog", { name: "New account" })
    await user.type(within(dialog).getByLabelText("Name"), "Everyday")
    await user.type(within(dialog).getByLabelText("Balance"), "250")
    await user.click(within(dialog).getByRole("button", { name: "Add account" }))
    await waitFor(() =>
      expect(useBudget.getState().accounts).toEqual([
        expect.objectContaining({ name: "Everyday", kind: "checking", openingBalance: 250_00 }),
      ]),
    )
  })

  it("shows balances and net worth", async () => {
    await renderApp("/accounts", withAccounts())
    const assets = screen.getByRole("heading", { name: "Assets" }).closest("section")
    const debts = screen.getByRole("heading", { name: "Debts" }).closest("section")
    if (!assets || !debts) throw new Error("account panels")
    // Checking: 1000 + 4000 pay − 1500 rent. Card: 100 owed + 42.50 sushi.
    expect(within(assets).getAllByText("$3,500.00").length).toBeGreaterThan(0)
    expect(within(debts).getAllByText("$142.50").length).toBeGreaterThan(0)
    expect(screen.getAllByText("$3,358").length).toBeGreaterThan(0) // net worth, shown without cents
  })

  it("asks for the amount owed on a debt and stores it as negative", async () => {
    const { user } = await renderApp("/accounts", withAccounts())
    await user.click(screen.getByRole("button", { name: "New account" }))
    const dialog = await screen.findByRole("dialog", { name: "New account" })
    await user.type(within(dialog).getByLabelText("Name"), "Car loan")
    await user.click(within(dialog).getByLabelText("Kind"))
    await user.click(await screen.findByRole("option", { name: "Loan" }))
    await user.type(within(dialog).getByLabelText("Amount owed"), "9000")
    await user.click(within(dialog).getByRole("button", { name: "Add account" }))
    await waitFor(() =>
      expect(useBudget.getState().accounts.find((a) => a.name === "Car loan")).toMatchObject({
        kind: "loan",
        openingBalance: -9000_00,
      }),
    )
  })

  it("records a card payment as a transfer that leaves budgets alone", async () => {
    const { user } = await renderApp("/accounts", withAccounts())
    await user.click(screen.getByRole("button", { name: "Card options" }))
    await user.click(await screen.findByRole("menuitem", { name: "Transfer money" }))
    const dialog = await screen.findByRole("dialog", { name: "New transfer" })
    // Opened from the card, so it starts as the "from" side; swap to pay the card from checking.
    await user.click(within(dialog).getByLabelText("From"))
    await user.click(await screen.findByRole("option", { name: "Checking" }))
    await user.click(within(dialog).getByLabelText("To"))
    await user.click(await screen.findByRole("option", { name: "Card" }))
    await user.type(within(dialog).getByLabelText("Amount"), "142.50")
    await user.click(within(dialog).getByRole("button", { name: "Add transfer" }))

    await waitFor(() =>
      expect(useBudget.getState().transfers).toEqual([
        expect.objectContaining({ fromAccountId: "a-chk", toAccountId: "a-card", amount: 142_50 }),
      ]),
    )
    expect(useBudget.getState().transactions).toHaveLength(4)
    const debts = screen.getByRole("heading", { name: "Debts" }).closest("section")
    if (!debts) throw new Error("debts panel")
    expect(within(debts).getAllByText("$0.00").length).toBeGreaterThan(0)
  })

  it("archives an account out of net worth and restores it", async () => {
    const { user } = await renderApp("/accounts", withAccounts())
    await user.click(screen.getByRole("button", { name: "Card options" }))
    await user.click(await screen.findByRole("menuitem", { name: "Archive" }))
    await waitFor(() => expect(useBudget.getState().accounts.find((a) => a.id === "a-card")?.archived).toBe(true))
    expect(screen.queryByRole("heading", { name: "Debts" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /Card/ }))
    await waitFor(() => expect(useBudget.getState().accounts.find((a) => a.id === "a-card")?.archived).toBeUndefined())
  })

  it("filters transactions to an account from its menu", async () => {
    const { user, router } = await renderApp("/accounts", withAccounts())
    await user.click(screen.getByRole("button", { name: "Card options" }))
    await user.click(await screen.findByRole("menuitem", { name: "View transactions" }))
    await waitFor(() => expect(router.state.location.search).toMatchObject({ account: "a-card", scope: "all" }))
    expect(await screen.findByText("Sushi bar")).toBeInTheDocument()
    expect(screen.queryByText("Landlord")).not.toBeInTheDocument()
  })
})
