import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { toSlices } from "@/components/charts/category-donut"
import type { Category } from "@/domain/types"
import { Segmented } from "./segmented"
import { Delta } from "./stat"

const cat = (id: string, group: Category["group"]): Category => ({
  id,
  name: id,
  type: "expense",
  group,
  defaultBudget: 0,
  icon: "tag",
})

describe("Delta", () => {
  it("says whether a change is better or worse, not just its color", () => {
    const { rerender } = render(<Delta value={0.12} />)
    expect(screen.getByText("12%")).toBeInTheDocument()
    expect(screen.getByText("(better)")).toBeInTheDocument()
    rerender(<Delta value={0.12} upIsGood={false} />)
    expect(screen.getByText("(worse)")).toBeInTheDocument()
  })

  it("shows a dash when there is nothing to compare", () => {
    render(<Delta value={null} />)
    expect(screen.getByText("—")).toBeInTheDocument()
  })

  it("formats ratio changes as points", () => {
    render(<Delta value={-0.034} format="points" />)
    expect(screen.getByText("3 pts")).toBeInTheDocument()
  })
})

describe("Segmented", () => {
  const options = [
    { value: "month", label: "This month" },
    { value: "all", label: "All time" },
  ] as const

  it("marks the current option and reports a new choice", async () => {
    const onChange = vi.fn()
    render(<Segmented ariaLabel="Period" value="month" onChange={onChange} options={[...options]} />)
    expect(screen.getByRole("radio", { name: "This month" })).toHaveAttribute("aria-checked", "true")
    await userEvent.click(screen.getByRole("radio", { name: "All time" }))
    expect(onChange).toHaveBeenCalledWith("all")
  })

  it("never clears the selection when the active option is clicked again", async () => {
    const onChange = vi.fn()
    render(<Segmented ariaLabel="Period" value="month" onChange={onChange} options={[...options]} />)
    await userEvent.click(screen.getByRole("radio", { name: "This month" }))
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe("toSlices", () => {
  it("colors slices by budget group, stepping shades within a group, and folds the tail", () => {
    const rows = [
      { category: cat("rent", "needs"), amount: 500, count: 1 },
      { category: cat("food", "needs"), amount: 300, count: 1 },
      { category: cat("fun", "wants"), amount: 200, count: 1 },
      { category: cat("tiny", "wants"), amount: 10, count: 1 },
    ]
    const slices = toSlices(rows, 3)
    expect(slices.map((s) => s.key)).toEqual(["rent", "food", "fun", "other"])
    expect(slices[0]?.color).toContain("var(--needs) 100%")
    expect(slices[1]?.color).toContain("var(--needs) 78%")
    expect(slices[2]?.color).toContain("var(--wants) 100%")
    expect(slices[3]).toMatchObject({ label: "Everything else", value: 10 })
  })
})
