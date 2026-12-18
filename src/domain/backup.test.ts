import { describe, expect, it } from "vitest"
import {
  type Backup,
  backupFileName,
  countSections,
  describeBackup,
  describePeriod,
  type ExportOptions,
  exportData,
  isFullExport,
  joinList,
  mergeExport,
  missingAccounts,
  missingCategories,
  type PartialExport,
  parseBackup,
  SECTIONS,
  toBackup,
} from "./backup"
import { emptyData, generateDemoData } from "./seed"
import type { BudgetData, Transaction } from "./types"

const at = new Date("2026-11-27T10:00:00Z")

const tx = (id: string, date: string, over: Partial<Transaction> = {}): Transaction => ({
  id,
  date,
  amount: 10_00,
  type: "expense",
  categoryId: "cat-groceries",
  payee: id,
  tags: [],
  ...over,
})

/** Three months of a little of everything. */
function sample(): BudgetData {
  return {
    ...emptyData(),
    accounts: [
      { id: "a-check", name: "Checking", kind: "checking", openingBalance: 0, openedOn: "2026-01-01" },
      { id: "a-save", name: "Savings", kind: "savings", openingBalance: 0, openedOn: "2026-01-01" },
      { id: "a-card", name: "Card", kind: "credit", openingBalance: 0, openedOn: "2026-01-01" },
    ],
    transactions: [
      tx("t-nov", "2026-11-03", { accountId: "a-card" }),
      tx("t-oct-pay", "2026-10-31", { type: "income", categoryId: "cat-salary", accountId: "a-check" }),
      tx("t-oct", "2026-10-02", { categoryId: "cat-dining" }),
      tx("t-sep", "2026-09-15", { categoryId: "cat-rent" }),
    ],
    transfers: [
      { id: "x-oct", date: "2026-10-05", amount: 50_00, fromAccountId: "a-check", toAccountId: "a-save" },
      { id: "x-sep", date: "2026-09-05", amount: 50_00, fromAccountId: "a-check", toAccountId: "a-card" },
    ],
    budgets: { "2026-09": { "cat-rent": 1600_00 }, "2026-10": { "cat-dining": 200_00, "cat-travel": 50_00 } },
    sources: [{ id: "s-acme", name: "Acme", categoryId: "cat-salary" }],
  }
}

const october: Omit<ExportOptions, "sections"> = { from: "2026-10-01", to: "2026-10-31", txKind: "all" }

const partial = (data: BudgetData, options: ExportOptions): PartialExport => {
  const file = exportData(data, options, at)
  if (file.scope.kind !== "partial") throw new Error("expected a partial export")
  // Safe: the scope says it is partial.
  return file as PartialExport
}

describe("full backups", () => {
  it("round-trips the whole dataset", () => {
    const data = generateDemoData()
    const parsed = parseBackup(JSON.stringify(toBackup(data, at)))
    expect(parsed).toEqual({
      ok: true,
      backup: { app: "raven", version: 2, exportedAt: "2026-11-27T10:00:00.000Z", scope: { kind: "full" }, data },
    })
  })

  it("reads version 1 files as full backups", () => {
    const data = generateDemoData()
    const parsed = parseBackup(JSON.stringify({ app: "raven", version: 1, exportedAt: "x", data }))
    expect(parsed.ok && parsed.backup).toEqual({
      app: "raven",
      version: 2,
      exportedAt: "x",
      scope: { kind: "full" },
      data,
    })
  })

  it("accepts version 1 backups made before accounts and income sources existed", () => {
    const { sources: _, accounts: __, transfers: ___, ...old } = emptyData()
    const parsed = parseBackup(JSON.stringify({ app: "raven", version: 1, exportedAt: "x", data: old }))
    expect(parsed.ok && parsed.backup.data).toMatchObject({ sources: [], accounts: [], transfers: [] })
  })

  it("names full backups and partial exports differently", () => {
    const data = sample()
    expect(backupFileName(toBackup(data, at), "2026-11-27")).toBe("raven-backup-2026-11-27.json")
    expect(backupFileName(exportData(data, { ...october, sections: SECTIONS }, at), "2026-11-27")).toBe(
      "raven-export-2026-11-27.json",
    )
  })
})

describe("parsing", () => {
  it.each([
    ["not json", "{oops", "That file isn't valid JSON."],
    ["another app's file", JSON.stringify({ app: "crow", data: {} }), "That file isn't a Raven export."],
    ["a plain array", "[1, 2]", "That file isn't a Raven export."],
    [
      "a newer format",
      JSON.stringify({ app: "raven", version: 3, exportedAt: "", data: emptyData() }),
      "That file was made by a different version of Raven.",
    ],
    [
      "broken data",
      JSON.stringify({ app: "raven", version: 1, exportedAt: "", data: { categories: "nope" } }),
      "That file is damaged or incomplete.",
    ],
    [
      "a partial export with no sections",
      JSON.stringify({
        app: "raven",
        version: 2,
        exportedAt: "",
        scope: { kind: "partial", sections: [], txKind: "all" },
        data: {},
      }),
      "That file is damaged or incomplete.",
    ],
  ])("rejects %s", (_, text, error) => {
    expect(parseBackup(text)).toEqual({ ok: false, error })
  })

  it("rejects a full backup without the built-in catch-all categories", () => {
    const data = { ...emptyData(), categories: emptyData().categories.filter((c) => c.id !== "cat-misc") }
    expect(parseBackup(JSON.stringify(toBackup(data, at)))).toEqual({
      ok: false,
      error: "That backup is missing the built-in Other income and Miscellaneous categories.",
    })
  })

  it("rejects a file whose records point at missing categories", () => {
    const data = emptyData()
    data.transactions = [tx("t", "2026-11-01", { categoryId: "cat-gone" })]
    data.sources = [{ id: "s", name: "Acme", categoryId: "cat-gone-too" }]
    expect(missingCategories(data)).toEqual(["cat-gone", "cat-gone-too"])
    expect(parseBackup(JSON.stringify(toBackup(data, at)))).toEqual({
      ok: false,
      error: "That file refers to categories it doesn't include (cat-gone, cat-gone-too).",
    })
  })

  it("rejects a file whose records point at missing accounts", () => {
    const data = emptyData()
    data.transfers = [{ id: "x", date: "2026-11-01", amount: 100, fromAccountId: "a-1", toAccountId: "a-2" }]
    expect(missingAccounts(data)).toEqual(["a-1", "a-2"])
    expect(parseBackup(JSON.stringify(toBackup(data, at)))).toEqual({
      ok: false,
      error: "That file refers to accounts it doesn't include (a-1, a-2).",
    })
  })

  it("checks references inside a partial export too", () => {
    const file = partial(sample(), { ...october, sections: ["transactions"] })
    const broken = { ...file, data: { ...file.data, categories: [] } }
    expect(parseBackup(JSON.stringify(broken))).toMatchObject({ ok: false })
  })
})

describe("partial exports", () => {
  it("is a full backup only for every section, all time and every transaction", () => {
    expect(isFullExport({ sections: SECTIONS, txKind: "all" })).toBe(true)
    expect(isFullExport({ sections: SECTIONS, txKind: "income" })).toBe(false)
    expect(isFullExport({ sections: SECTIONS, txKind: "all", from: "2026-01-01" })).toBe(false)
    expect(isFullExport({ sections: SECTIONS.slice(1), txKind: "all" })).toBe(false)
  })

  it("limits dated records to the period and keeps undated ones whole", () => {
    const file = partial(sample(), { ...october, sections: SECTIONS })
    expect(file.scope).toEqual({ kind: "partial", sections: [...SECTIONS], ...october })
    expect(file.data.transactions?.map((t) => t.id)).toEqual(["t-oct-pay", "t-oct"])
    expect(file.data.transfers?.map((t) => t.id)).toEqual(["x-oct"])
    expect(file.data.budgets).toEqual({ "2026-10": { "cat-dining": 200_00, "cat-travel": 50_00 } })
    expect(file.data.sources).toHaveLength(1)
    expect(file.data.categories).toHaveLength(emptyData().categories.length)
  })

  it("takes only income or only spending when asked", () => {
    const income = partial(sample(), { sections: ["transactions"], txKind: "income" })
    expect(income.data.transactions?.map((t) => t.id)).toEqual(["t-oct-pay"])
    const spending = partial(sample(), { ...october, sections: ["transactions"], txKind: "expense" })
    expect(spending.data.transactions?.map((t) => t.id)).toEqual(["t-oct"])
  })

  it("leaves out unchosen sections but brings the categories and accounts its records use", () => {
    const file = partial(sample(), { ...october, sections: ["transactions"] })
    expect(Object.keys(file.data).sort()).toEqual(["accounts", "categories", "transactions"])
    expect(file.data.categories?.map((c) => c.id).sort()).toEqual(["cat-dining", "cat-salary"])
    expect(file.data.accounts?.map((a) => a.id)).toEqual(["a-check"])
    expect(parseBackup(JSON.stringify(file))).toEqual({ ok: true, backup: file })
  })

  it("counts what each section would export", () => {
    expect(countSections(sample(), { ...october })).toEqual({
      transactions: 2,
      transfers: 1,
      budgets: 2,
      sources: 1,
      recurring: 0,
      goals: 0,
      categories: emptyData().categories.length,
      accounts: 3,
      settings: 1,
    })
    expect(countSections(sample(), { txKind: "income" }).transactions).toBe(1)
  })
})

describe("merging a partial export", () => {
  it("adds new records, updates ones with the same id and removes nothing", () => {
    const current = sample()
    const theirs = sample()
    theirs.transactions = [
      tx("t-new", "2026-10-20", { categoryId: "cat-dining" }),
      { ...tx("t-oct", "2026-10-02", { categoryId: "cat-dining" }), amount: 99_00 },
    ]
    const file = partial(theirs, { ...october, sections: ["transactions"] })
    const { data, added, updated } = mergeExport(current, file)

    expect(added).toBe(1)
    expect(updated).toBe(1)
    expect(data.transactions.map((t) => t.id)).toEqual(["t-nov", "t-oct-pay", "t-new", "t-oct", "t-sep"])
    expect(data.transactions.find((t) => t.id === "t-oct")?.amount).toBe(99_00)
    expect(data.transfers).toEqual(current.transfers)
    expect(data.categories).toEqual(current.categories)
  })

  it("adds referenced categories and accounts that are missing without overwriting yours", () => {
    const theirs = sample()
    theirs.categories = theirs.categories.map((c) => (c.id === "cat-dining" ? { ...c, name: "Eating out" } : c))
    theirs.categories.push({
      id: "cat-boat",
      name: "Boat",
      type: "expense",
      group: "wants",
      defaultBudget: 0,
      icon: "car",
    })
    theirs.transactions.push(tx("t-boat", "2026-10-09", { categoryId: "cat-boat" }))
    const file = partial(theirs, { ...october, sections: ["transactions"] })

    const current = emptyData()
    const { data } = mergeExport(current, file)
    expect(data.categories.find((c) => c.id === "cat-dining")?.name).toBe("Dining out")
    expect(data.categories.find((c) => c.id === "cat-boat")?.name).toBe("Boat")
    expect(data.accounts.map((a) => a.id)).toEqual(["a-check"])
    expect(missingCategories(data)).toEqual([])
    expect(missingAccounts(data)).toEqual([])
  })

  it("overwrites categories when they were chosen", () => {
    const theirs = sample()
    theirs.categories = theirs.categories.map((c) => (c.id === "cat-dining" ? { ...c, name: "Eating out" } : c))
    const { data } = mergeExport(sample(), partial(theirs, { sections: ["categories"], txKind: "all" }))
    expect(data.categories.find((c) => c.id === "cat-dining")?.name).toBe("Eating out")
  })

  it("merges budget amounts by month and category, and replaces settings", () => {
    const theirs = sample()
    theirs.budgets = { "2026-10": { "cat-dining": 300_00 }, "2026-11": { "cat-travel": 20_00 } }
    theirs.settings = { ...theirs.settings, currency: "EUR" }
    const { data, added, updated } = mergeExport(
      sample(),
      partial(theirs, { sections: ["budgets", "settings"], txKind: "all" }),
    )
    expect(data.budgets).toEqual({
      "2026-09": { "cat-rent": 1600_00 },
      "2026-10": { "cat-dining": 300_00, "cat-travel": 50_00 },
      "2026-11": { "cat-travel": 20_00 },
    })
    expect([added, updated]).toEqual([1, 1])
    expect(data.settings.currency).toBe("EUR")
  })
})

describe("descriptions", () => {
  it("summarizes a full backup", () => {
    expect(describeBackup(toBackup(emptyData(), at))).toBe("20 categories")
    expect(describeBackup(toBackup(sample(), at))).toBe(
      "4 transactions, 2 transfers, 3 monthly budget amounts, 1 income source, 20 categories and 3 accounts",
    )
  })

  it("summarizes a partial export with the records it brought along", () => {
    const income = partial(sample(), { sections: ["transactions", "sources"], txKind: "income" })
    expect(describeBackup(income)).toBe(
      "1 income transaction and 1 income source, plus the 1 category and 1 account they use",
    )
    const settings = partial(sample(), { sections: ["settings"], txKind: "all" })
    expect(describeBackup(settings)).toBe("settings")
    const empty: Backup = partial(emptyData(), { ...october, sections: ["transfers"] })
    expect(describeBackup(empty)).toBe("no records")
  })

  it("describes the period", () => {
    expect(describePeriod(october, "en-US")).toBe("Oct 1, 2026 to Oct 31, 2026")
    expect(describePeriod({ from: "2026-10-01" }, "en-US")).toBe("from Oct 1, 2026 on")
    expect(describePeriod({ to: "2026-10-31" }, "en-US")).toBe("up to Oct 31, 2026")
    expect(describePeriod({}, "en-US")).toBeNull()
  })

  it("joins lists in plain English", () => {
    expect(joinList([])).toBe("")
    expect(joinList(["a"])).toBe("a")
    expect(joinList(["a", "b"])).toBe("a and b")
    expect(joinList(["a", "b", "c"])).toBe("a, b and c")
  })
})
