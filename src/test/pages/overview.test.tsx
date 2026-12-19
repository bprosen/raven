import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { renderApp } from "@/test/render-app"

describe("Overview page", () => {
  it("summarizes this month's income, spending and what's left", async () => {
    await renderApp("/")
    expect(screen.getByRole("heading", { level: 1, name: /overview/i })).toBeInTheDocument()
    // Income 4,000; spending (needs + wants) 1,500 + 42.50 + 85.20 = 1,627.70
    expect(await screen.findAllByText("$4,000")).not.toHaveLength(0)
    expect(screen.getAllByText("$1,628").length).toBeGreaterThan(0)
    expect(screen.getAllByText("$2,372").length).toBeGreaterThan(0)
  })

  it("lists the categories closest to their limit", async () => {
    await renderApp("/")
    const health = screen.getByRole("heading", { name: "Closest to the limit" }).closest("section")
    expect(health).not.toBeNull()
    expect(within(health as HTMLElement).getByText("Rent")).toBeInTheDocument()
  })

  it("draws each category's spending as a usage bar with its status in words", async () => {
    await renderApp("/")
    const health = screen.getByRole("heading", { name: "Closest to the limit" }).closest("section") as HTMLElement
    expect(within(health).getAllByRole("img", { name: /% used$|^No budget set$/ }).length).toBeGreaterThan(0)
    expect(
      within(health).getAllByText(/^(On track|Fully used|Close to limit|Over budget|No budget set)$/).length,
    ).toBeGreaterThan(0)
  })

  it("shows upcoming scheduled bills", async () => {
    await renderApp("/")
    expect(screen.getByText("Gym membership")).toBeInTheDocument()
  })
})
