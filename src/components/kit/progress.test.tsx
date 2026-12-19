import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Meter, StatusLabel } from "./progress"

const bar = (name: string) => screen.getByRole("img", { name })
const parts = (el: HTMLElement) => Array.from(el.children).filter((c): c is HTMLElement => c instanceof HTMLElement)

describe("Meter", () => {
  it("fills to the share used and marks an even pace", () => {
    render(<Meter ratio={0.45} status="under" pace={0.58} />)
    const [fill, tick] = parts(bar("45% used"))
    expect(fill?.style.width).toBe("45%")
    expect(fill?.style.background).toBe("var(--needs)")
    expect(tick?.style.left).toBe("58%")
  })

  it("shows money past the limit in red after the limit, rescaling the pace tick", () => {
    render(<Meter ratio={1.6} status="over" pace={0.58} />)
    const [fill, over, tick] = parts(bar("160% used"))
    // The bar spans 0–160%, so the limit sits at 1 / 1.6 = 62.5%.
    expect(fill?.style.width).toBe("62.5%")
    expect(over?.style.left).toBe("62.5%")
    expect(over?.className).toContain("bg-(--bad)")
    expect(Number.parseFloat(tick?.style.left ?? "")).toBeCloseTo(36.25)
  })

  it("leaves the pace tick off at the edges of the month and without a budget", () => {
    const { rerender } = render(<Meter ratio={0.2} status="under" pace={1} />)
    expect(parts(bar("20% used"))).toHaveLength(1)
    rerender(<Meter ratio={0} status="unbudgeted" pace={0.5} />)
    const [fill, ...rest] = parts(bar("No budget set"))
    expect(fill?.style.background).toBe("var(--unassigned)")
    expect(rest).toHaveLength(0)
  })
})

describe("StatusLabel", () => {
  it("uses words alone when nothing needs deciding", () => {
    render(<StatusLabel status="under" />)
    const label = screen.getByText("On track")
    expect(label.querySelector("svg")).toBeNull()
    expect(label.className).toContain("font-normal")
  })

  it("adds an icon and weight when a status needs a decision", () => {
    render(
      <>
        <StatusLabel status="over" />
        <StatusLabel status="near" />
        <StatusLabel status="unbudgeted" />
      </>,
    )
    for (const text of ["Over budget", "Close to limit", "No budget set"]) {
      const label = screen.getByText(text)
      expect(label.querySelector("svg")).not.toBeNull()
      expect(label.className).toContain("font-semibold")
    }
  })

  it("confirms a funded category with a check", () => {
    render(<StatusLabel status="funded" />)
    expect(screen.getByText("Funded").querySelector("svg")).not.toBeNull()
  })
})
