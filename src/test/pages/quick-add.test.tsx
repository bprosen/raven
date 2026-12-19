import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { addDays, today } from "@/domain/dates"
import { useBudget } from "@/store/budget-store"
import { renderApp } from "@/test/render-app"

const line = () => screen.getByRole("textbox", { name: "Quick add" })
const form = () => screen.getByRole("group", { name: "Transaction" })
const field = (name: string | RegExp) => within(form()).getByLabelText(name)
const count = () => useBudget.getState().transactions.length
const byAmount = (amount: number) => useBudget.getState().transactions.find((t) => t.amount === amount)

describe("Quick add", () => {
  it("fills the fields from the line as you type", async () => {
    const { user } = await renderApp("/transactions")
    await user.type(line(), "18 corner market yesterday")
    expect(field("Amount")).toHaveValue("18")
    expect(field("Payee")).toHaveValue("Corner market")
    expect(field("Date")).toHaveValue(addDays(today(), -1))
    expect(field(/^Category/)).toHaveTextContent("Groceries")
    expect(within(form()).getByText("Category · from past transactions")).toBeInTheDocument()
  })

  it("keeps the fields after adding, so the next charge only needs a new amount", async () => {
    const { user } = await renderApp("/transactions")
    const before = count()
    await user.type(line(), "12.50 corner market{Enter}")
    expect(line()).toHaveValue("")
    expect(line()).toHaveFocus()
    expect(field("Payee")).toHaveValue("Corner market")

    // Only the amount and day change; payee and category carry over.
    await user.type(line(), "30 yesterday{Enter}")
    const amount = field("Amount")
    await user.clear(amount)
    await user.type(amount, "7.25{Enter}")

    expect(count()).toBe(before + 3)
    for (const [cents, date] of [
      [12_50, today()],
      [30_00, addDays(today(), -1)],
      [7_25, addDays(today(), -1)],
    ] as const) {
      expect(byAmount(cents)).toMatchObject({
        type: "expense",
        payee: "Corner market",
        categoryId: "cat-groceries",
        date,
      })
    }
    const recent = screen.getByRole("region", { name: "Added just now" })
    expect(within(recent).getAllByRole("listitem")).toHaveLength(3)
  })

  it("adds from the fields alone", async () => {
    const { user } = await renderApp("/transactions")
    await user.type(field("Amount"), "9")
    await user.type(field("Payee"), "Corner market")
    expect(field(/^Category/)).toHaveTextContent("Groceries")
    fireEvent.change(field("Date"), { target: { value: "2026-01-02" } })
    await user.click(screen.getByRole("button", { name: "Add" }))
    expect(byAmount(9_00)).toMatchObject({ payee: "Corner market", categoryId: "cat-groceries", date: "2026-01-02" })
  })

  it("keeps a category you picked when the payee changes", async () => {
    const { user } = await renderApp("/transactions")
    await user.click(field(/^Category/))
    await user.click(await screen.findByRole("option", { name: /Dining out/ }))
    await user.type(field("Payee"), "Corner market")
    expect(field(/^Category/)).toHaveTextContent("Dining out")
  })

  it("records income with a leading +", async () => {
    const { user } = await renderApp("/transactions")
    await user.type(line(), "+50 gift #other{Enter}")
    expect(useBudget.getState().transactions.find((t) => t.payee === "gift")).toMatchObject({
      type: "income",
      amount: 50_00,
      categoryId: "cat-other-income",
    })
  })

  it("won't add while the line has a problem, and says why", async () => {
    const { user } = await renderApp("/transactions")
    const before = count()
    await user.type(line(), "12 lunch #zzz{Enter}")
    expect(screen.getByText("No category matches “zzz”")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled()
    expect(count()).toBe(before)
  })

  it("completes payees and categories with Tab", async () => {
    const { user } = await renderApp("/transactions")
    await user.type(line(), "9 corn")
    await user.tab()
    expect(line()).toHaveValue("9 Corner market ")
    await user.type(line(), "#din")
    await user.tab()
    expect(line()).toHaveValue("9 Corner market #dining-out ")
    expect(line()).toHaveFocus()
  })

  it("clears everything with Clear", async () => {
    const { user } = await renderApp("/transactions")
    await user.type(line(), "12 corner market{Enter}")
    await user.click(screen.getByRole("button", { name: "Clear" }))
    expect(field("Payee")).toHaveValue("")
    expect(field("Amount")).toHaveValue("")
    expect(field("Date")).toHaveValue(today())
  })

  it("undoes a line it just added", async () => {
    const { user } = await renderApp("/transactions")
    const before = count()
    await user.type(line(), "7 bagel{Enter}")
    expect(count()).toBe(before + 1)
    await user.click(screen.getByRole("button", { name: "Undo bagel" }))
    expect(count()).toBe(before)
    expect(screen.queryByRole("region", { name: "Added just now" })).not.toBeInTheDocument()
  })

  it("opens the full form with the fields filled in", async () => {
    const { user } = await renderApp("/transactions")
    await user.type(line(), "30 corner market")
    await user.click(screen.getByRole("button", { name: "Add with more details" }))
    const dialog = await screen.findByRole("dialog", { name: "New transaction" })
    expect(within(dialog).getByLabelText("Payee")).toHaveValue("Corner market")
    expect(within(dialog).getByLabelText("Category")).toHaveTextContent("Groceries")
  })

  it("asks before adding the same transaction twice in a row", async () => {
    const { user } = await renderApp("/transactions")
    const before = count()
    await user.type(line(), "12 corner market{Enter}")
    expect(count()).toBe(before + 1)

    // A second Enter with nothing changed only asks.
    await user.keyboard("{Enter}")
    expect(count()).toBe(before + 1)
    expect(screen.getByRole("status")).toHaveTextContent("Same as the one you just added")

    // A third adds it on purpose.
    await user.click(screen.getByRole("button", { name: "Add again" }))
    expect(count()).toBe(before + 2)
  })

  it("doesn't ask when something changed since the last add", async () => {
    const { user } = await renderApp("/transactions")
    const before = count()
    await user.type(line(), "12 corner market{Enter}")
    await user.type(line(), "13{Enter}")
    expect(count()).toBe(before + 2)
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("stays income when you type a payee after choosing Income", async () => {
    const { user } = await renderApp("/transactions")
    await user.click(within(form()).getByRole("radio", { name: "Income" }))
    await user.type(line(), "500 freelance logo{Enter}")
    expect(byAmount(500_00)).toMatchObject({ type: "income", payee: "freelance logo" })
  })

  it("keeps a payee within what the server accepts", async () => {
    await renderApp("/transactions")
    expect(field("Payee")).toHaveAttribute("maxLength", "200")
  })

  it("won't add a payee longer than the server accepts", async () => {
    const { user } = await renderApp("/transactions")
    const before = count()
    await user.type(line(), `5 ${"x".repeat(201)}{Enter}`)
    expect(screen.getByText("The payee is too long (200 characters at most)")).toBeInTheDocument()
    expect(count()).toBe(before)
  })

  it("shows the year for an added transaction from another year", async () => {
    const { user } = await renderApp("/transactions")
    await user.type(line(), "5 bagel 2025-03-04{Enter}")
    const recent = screen.getByRole("region", { name: "Added just now" })
    expect(within(recent).getByText(/Mar 4, 2025/)).toBeInTheDocument()
  })

  it("keeps the Transactions filters when A is pressed there", async () => {
    const { user, router } = await renderApp("/transactions?type=expense&q=market")
    await user.keyboard("a")
    await waitFor(() => expect(line()).toHaveFocus())
    expect(router.state.location.search).toMatchObject({ type: "expense", q: "market" })
  })

  it("focuses the line when Quick add is chosen in the palette", async () => {
    const { user, router } = await renderApp("/")
    await user.keyboard("{Meta>}k{/Meta}")
    const palette = await screen.findByRole("dialog", { name: "Command palette" })
    await user.click(within(palette).getByRole("option", { name: /Quick add/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe("/transactions"))
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Command palette" })).not.toBeInTheDocument())
    await waitFor(() => expect(line()).toHaveFocus())
  })

  it("jumps to the line with A from any page", async () => {
    const { user, router } = await renderApp("/")
    await user.keyboard("a")
    await waitFor(() => expect(router.state.location.pathname).toBe("/transactions"))
    await waitFor(() => expect(line()).toHaveFocus())
  })
})
