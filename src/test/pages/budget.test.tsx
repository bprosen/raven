import { screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { currentMonth } from "@/domain/dates"
import { useBudget } from "@/store/budget-store"
import { renderApp } from "@/test/render-app"

describe("Budget page", () => {
  it("shows how much expected income is left to assign", async () => {
    await renderApp("/budget")
    expect(screen.getByRole("heading", { level: 1, name: /budget/i })).toBeInTheDocument()
    // Expected 5,200 (salary + side income) − assigned 4,530 (all expense defaults)
    expect(screen.getByText("Left to assign")).toBeInTheDocument()
    expect(screen.getAllByText("$670").length).toBeGreaterThan(0)
  })

  it("has a section per budget group plus income", async () => {
    await renderApp("/budget")
    for (const name of ["Income", "Needs", "Wants", "Savings & debt"]) {
      expect(screen.getAllByText(name).length).toBeGreaterThan(0)
    }
  })

  it("overrides one month's budget inline and can reset it", async () => {
    const { user } = await renderApp("/budget")
    const input = screen.getByLabelText("Rent budget this month")
    await user.clear(input)
    await user.type(input, "1600{Enter}")
    await waitFor(() => expect(useBudget.getState().budgets[currentMonth()]?.["cat-rent"]).toBe(1600_00))
    await user.click(await screen.findByRole("button", { name: "Reset Rent to the default budget" }))
    await waitFor(() => expect(useBudget.getState().budgets[currentMonth()]).toBeUndefined())
  })

  it("marks categories that went over budget", async () => {
    const data = (await import("@/test/render-app")).fixture()
    data.transactions.push({
      id: "t-feast",
      date: data.transactions[0]?.date ?? "",
      amount: 400_00,
      type: "expense",
      categoryId: "cat-dining",
      payee: "Banquet",
      tags: [],
    })
    await renderApp("/budget", data)
    expect(screen.getAllByText("Over budget").length).toBeGreaterThan(0)
  })
})
