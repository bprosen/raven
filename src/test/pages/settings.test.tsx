import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { type Backup, exportData, parseBackup, toBackup } from "@/domain/backup"
import { addDays, currentMonth, firstDay, lastDay, today } from "@/domain/dates"
import { emptyData, generateDemoData } from "@/domain/seed"
import { useBudget } from "@/store/budget-store"
import { fixture, renderApp } from "@/test/render-app"

const jsonFile = (content: unknown) => new File([JSON.stringify(content)], "raven.json", { type: "application/json" })

let createObjectURL = vi.fn((_: Blob) => "blob:export")
let click = vi.spyOn(HTMLAnchorElement.prototype, "click")

/** The file the last export handed the browser to download. */
async function downloaded(): Promise<{ name: string; backup: Backup }> {
  expect(click).toHaveBeenCalledOnce()
  const link = click.mock.contexts[0]
  const parsed = parseBackup((await createObjectURL.mock.calls[0]?.[0]?.text()) ?? "")
  if (!(link instanceof HTMLAnchorElement) || !parsed.ok) throw new Error("no export was downloaded")
  return { name: link.download, backup: parsed.backup }
}

describe("Settings page", () => {
  beforeEach(() => {
    createObjectURL = vi.fn((_: Blob) => "blob:export")
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() })
    click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
  })
  afterEach(() => {
    localStorage.clear()
    click.mockRestore()
  })

  it("switches the theme and remembers it", async () => {
    const { user } = await renderApp("/settings")
    await user.click(screen.getByRole("radio", { name: /Light/ }))
    await waitFor(() => expect(document.documentElement).not.toHaveClass("dark"))
    expect(localStorage.getItem("raven-theme")).toBe("light")
  })

  it("saves a preset budget split", async () => {
    const { user } = await renderApp("/settings")
    await user.click(screen.getByRole("button", { name: "60/20/20" }))
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(useBudget.getState().settings.rule).toEqual({ needs: 60, wants: 20, savings: 20 }))
  })

  it("won't save a split that doesn't add up to 100", async () => {
    const { user } = await renderApp("/settings")
    const needs = screen.getByLabelText("Needs")
    await user.clear(needs)
    await user.type(needs, "70")
    expect(screen.getByText(/Adds up to 120%/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled()
  })

  it("asks before replacing data with the demo set", async () => {
    const { user } = await renderApp("/settings")
    await user.click(screen.getByRole("button", { name: /Load demo data/ }))
    const dialog = await screen.findByRole("alertdialog", { name: "Replace with demo data?" })
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(useBudget.getState().transactions).toHaveLength(4)
  })
  it("downloads a full backup by default", async () => {
    const { user } = await renderApp("/settings")
    await user.click(screen.getByRole("button", { name: /Export data/ }))
    const dialog = await screen.findByRole("dialog", { name: "Export data" })
    expect(within(dialog).getByText(/Full backup of 4 transactions/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Export" }))

    const { name, backup } = await downloaded()
    expect(name).toBe(`raven-backup-${today()}.json`)
    expect(backup.scope).toEqual({ kind: "full" })
    expect(backup.data.transactions).toHaveLength(4)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("exports only income transactions for a range of months", async () => {
    const { user } = await renderApp("/settings")
    await user.click(screen.getByRole("button", { name: /Export data/ }))
    const dialog = await screen.findByRole("dialog", { name: "Export data" })
    await user.click(within(dialog).getByRole("radio", { name: "Months" }))
    await user.click(within(dialog).getByRole("button", { name: "Clear all" }))
    expect(within(dialog).getByText("Choose at least one kind of data.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Export" })).toBeDisabled()

    await user.click(within(dialog).getByRole("checkbox", { name: /^Transactions/ }))
    await user.click(within(dialog).getByRole("radio", { name: "Income" }))
    expect(within(dialog).getByText(/Exports 1 income transaction, plus the 1 category they use/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Export" }))

    const { name, backup } = await downloaded()
    expect(name).toBe(`raven-export-${today()}.json`)
    expect(backup.scope).toEqual({
      kind: "partial",
      sections: ["transactions"],
      txKind: "income",
      from: firstDay(currentMonth()),
      to: lastDay(currentMonth()),
    })
    expect(backup.data.transactions?.map((t) => t.id)).toEqual(["t-pay"])
    expect(backup.data.categories?.map((c) => c.id)).toEqual(["cat-salary"])
    expect(backup.data.sources).toBeUndefined()
  })

  it("exports a range of dates and refuses one that ends before it starts", async () => {
    const { user } = await renderApp("/settings")
    await user.click(screen.getByRole("button", { name: /Export data/ }))
    const dialog = await screen.findByRole("dialog", { name: "Export data" })
    await user.click(within(dialog).getByRole("radio", { name: "Dates" }))
    const from = within(dialog).getByLabelText("From")
    fireEvent.change(from, { target: { value: addDays(today(), 1) } })
    expect(within(dialog).getByText("The start comes after the end.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Export" })).toBeDisabled()

    fireEvent.change(from, { target: { value: today() } })
    await user.click(within(dialog).getByRole("button", { name: "Export" }))
    const { backup } = await downloaded()
    expect(backup.data.transactions?.map((t) => t.id).sort()).toEqual(
      today() === firstDay(currentMonth()) ? ["t-food", "t-pay", "t-rent", "t-sushi"] : ["t-food", "t-sushi"],
    )
  })

  it("imports a full backup after confirming, replacing everything", async () => {
    const { user } = await renderApp("/settings")
    const demo = generateDemoData()
    await user.upload(screen.getByLabelText("Import file"), jsonFile(toBackup(demo, new Date())))

    const dialog = await screen.findByRole("alertdialog", { name: "Replace your data with this backup?" })
    expect(within(dialog).getByText(new RegExp(`${demo.transactions.length} transactions`))).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Replace with backup" }))
    await waitFor(() => expect(useBudget.getState().transactions).toHaveLength(demo.transactions.length))
    expect(useBudget.getState().sources).toEqual(demo.sources)
  })

  it("still imports backups made before partial exports", async () => {
    const { user } = await renderApp("/settings")
    const old = { app: "raven", version: 1, exportedAt: new Date().toISOString(), data: emptyData() }
    await user.upload(screen.getByLabelText("Import file"), jsonFile(old))
    const dialog = await screen.findByRole("alertdialog", { name: "Replace your data with this backup?" })
    await user.click(within(dialog).getByRole("button", { name: "Replace with backup" }))
    await waitFor(() => expect(useBudget.getState().transactions).toHaveLength(0))
  })

  it("merges a partial export into your data after confirming", async () => {
    const { user } = await renderApp("/settings")
    const theirs = fixture()
    const sushi = theirs.transactions.find((t) => t.id === "t-sushi")
    if (!sushi) throw new Error("fixture changed")
    theirs.transactions = [
      { ...sushi, amount: 50_00 },
      {
        id: "t-new",
        date: today(),
        amount: 12_00,
        type: "expense",
        categoryId: "cat-travel",
        payee: "Train",
        tags: [],
      },
    ]
    const file = exportData(theirs, { sections: ["transactions"], txKind: "all" }, new Date())
    await user.upload(screen.getByLabelText("Import file"), jsonFile(file))

    const dialog = await screen.findByRole("alertdialog", { name: "Add this export to your data?" })
    expect(within(dialog).getByText(/has 2 transactions, plus the 2 categories they use/)).toBeInTheDocument()
    expect(within(dialog).getByText(/adds 1 record and updates 1 record already here/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Import" }))

    await waitFor(() => expect(useBudget.getState().transactions).toHaveLength(5))
    expect(useBudget.getState().transactions.find((t) => t.id === "t-sushi")?.amount).toBe(50_00)
    expect(useBudget.getState().goals).toHaveLength(1)
    expect(await screen.findByText("1 record added, 1 record updated.")).toBeInTheDocument()
  })

  it("shows the period a partial export covers", async () => {
    const { user } = await renderApp("/settings")
    const file = exportData(
      fixture(),
      { sections: ["transactions"], txKind: "all", from: "2026-03-01", to: "2026-03-31" },
      new Date(),
    )
    await user.upload(screen.getByLabelText("Import file"), jsonFile(file))
    const dialog = await screen.findByRole("alertdialog", { name: "Add this export to your data?" })
    expect(within(dialog).getByText(/covers Mar 1, 2026 to Mar 31, 2026 and has no records/)).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Import" })).toBeDisabled()
  })

  it("leaves out what an import won't change", async () => {
    const { user } = await renderApp("/settings")
    const theirs = { ...fixture(), settings: { ...fixture().settings, currency: "EUR" } }
    const file = exportData(theirs, { sections: ["sources", "settings"], txKind: "all" }, new Date())
    await user.upload(screen.getByLabelText("Import file"), jsonFile(file))
    const dialog = await screen.findByRole("alertdialog", { name: "Add this export to your data?" })
    expect(
      within(dialog).getByText(/Importing updates 1 record already here and replaces your settings\./),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Import" }))
    await waitFor(() => expect(useBudget.getState().settings.currency).toBe("EUR"))
  })

  it("keeps your data when an import is cancelled", async () => {
    const { user } = await renderApp("/settings")
    await user.upload(screen.getByLabelText("Import file"), jsonFile(toBackup(emptyData(), new Date())))
    const dialog = await screen.findByRole("alertdialog", { name: "Replace your data with this backup?" })
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(useBudget.getState().transactions).toHaveLength(4)
  })

  it("explains why a file can't be imported", async () => {
    const { user } = await renderApp("/settings")
    await user.upload(screen.getByLabelText("Import file"), new File(["{oops"], "notes.json"))
    expect(await screen.findByText("That file isn't valid JSON.")).toBeInTheDocument()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    expect(useBudget.getState().transactions).toHaveLength(4)
  })
})
