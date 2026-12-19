import { describe, expect, it } from "vitest"
import {
  completeQuickEntry,
  emptyQuickFields,
  mergeQuickEntry,
  parseDateWord,
  parseQuickEntry,
  type QuickContext,
  type QuickFields,
  quickContext,
} from "./quick-entry"
import { defaultCategories } from "./seed"
import type { Transaction } from "./types"

// 2026-12-17 is a Thursday.
const TODAY = "2026-12-17"

const tx = (payee: string, categoryId: string, date = "2026-12-01", type: Transaction["type"] = "expense") => ({
  id: `${payee}-${date}-${categoryId}`,
  date,
  amount: 10_00,
  type,
  categoryId,
  payee,
  tags: [],
})

const ctx = (over: Partial<Omit<QuickContext, "payees">> = {}): QuickContext =>
  quickContext({
    today: TODAY,
    categories: defaultCategories(),
    accounts: [
      { id: "a-visa", name: "Visa card", kind: "credit", openingBalance: 0, openedOn: "2020-01-01" },
      { id: "a-chk", name: "Checking", kind: "checking", openingBalance: 0, openedOn: "2020-01-01" },
      { id: "a-old", name: "Old savings", kind: "savings", openingBalance: 0, openedOn: "2020-01-01", archived: true },
    ],
    sources: [{ id: "src-acme", name: "Acme payroll", categoryId: "cat-salary", accountId: "a-chk" }],
    transactions: [tx("Corner Market", "cat-groceries"), tx("Corner Market", "cat-groceries", "2026-12-05")],
    ...over,
  })

describe("parseQuickEntry", () => {
  it("reads an amount and payee, and suggests the category from history", () => {
    expect(parseQuickEntry("12.50 corner market", ctx())).toEqual({
      type: "expense",
      amount: 12_50,
      payee: "Corner Market",
      date: TODAY,
      categoryId: "cat-groceries",
      categoryReason: "history",
      accountId: undefined,
      given: { type: false, date: false },
      problems: [],
    })
  })

  it("accepts the amount anywhere and with a currency sign", () => {
    expect(parseQuickEntry("coffee $4", ctx())).toMatchObject({ amount: 4_00, payee: "coffee" })
    expect(parseQuickEntry("1,234.56 laptop", ctx())).toMatchObject({ amount: 1234_56, payee: "laptop" })
  })

  it("only takes the first number as the amount", () => {
    expect(parseQuickEntry("20 7 eleven", ctx())).toMatchObject({ amount: 20_00, payee: "7 eleven" })
  })

  it("treats a leading + as income", () => {
    expect(parseQuickEntry("+50 gift from mum", ctx())).toMatchObject({
      type: "income",
      amount: 50_00,
      categoryId: undefined,
    })
  })

  it("treats a saved income source as income, with its spelling, category and account", () => {
    expect(parseQuickEntry("2400 acme PAYROLL", ctx())).toMatchObject({
      type: "income",
      payee: "Acme payroll",
      categoryId: "cat-salary",
      categoryReason: "source",
      accountId: "a-chk",
    })
  })

  it("picks a category with # by name, prefix or part of the name", () => {
    expect(parseQuickEntry("18 lunch #dining", ctx()).categoryId).toBe("cat-dining")
    expect(parseQuickEntry("18 lunch #dining-out", ctx()).categoryId).toBe("cat-dining")
    expect(parseQuickEntry("60 bill #internet", ctx()).categoryId).toBe("cat-phone")
    expect(parseQuickEntry("18 corner market #shop", ctx())).toMatchObject({
      categoryId: "cat-shopping",
      categoryReason: "tag",
    })
  })

  it("lets an income category make it income", () => {
    expect(parseQuickEntry("300 #side logo job", ctx())).toMatchObject({ type: "income", categoryId: "cat-side" })
  })

  it("explains a category of the wrong type or one that doesn't exist", () => {
    expect(parseQuickEntry("+30 #groceries", ctx()).problems).toEqual(["Groceries is an expense category"])
    expect(parseQuickEntry("30 #zzz", ctx()).problems).toEqual(["No category matches “zzz”"])
  })

  it("picks an active account with @", () => {
    expect(parseQuickEntry("9 snacks @visa", ctx()).accountId).toBe("a-visa")
    expect(parseQuickEntry("9 snacks @old", ctx()).problems).toEqual(["No account matches “old”"])
  })

  it("leaves a missing amount to the amount field", () => {
    expect(parseQuickEntry("corner market", ctx())).toMatchObject({ amount: null, problems: [] })
  })

  it("uses the type already chosen when the line doesn't say", () => {
    expect(parseQuickEntry("500 freelance logo", ctx(), "income")).toMatchObject({ type: "income" })
    expect(parseQuickEntry("500 freelance logo", ctx())).toMatchObject({ type: "expense" })
  })

  it("reads date words", () => {
    expect(parseQuickEntry("5 bus yesterday", ctx())).toMatchObject({ date: "2026-12-16", payee: "bus" })
    expect(parseQuickEntry("5 bus 12/3", ctx()).date).toBe("2026-12-03")
    expect(parseQuickEntry("5 bus 12/03/2026", ctx()).date).toBe("2026-12-03")
    expect(parseQuickEntry("12 lunch yesterday #dining", ctx())).toMatchObject({ date: "2026-12-16", payee: "lunch" })
    expect(parseQuickEntry("today", ctx()).date).toBe(TODAY)
  })

  it("only reads day words after the payee, so they can start a name", () => {
    expect(parseQuickEntry("8.99 sun valley pizza", ctx())).toMatchObject({
      payee: "sun valley pizza",
      date: TODAY,
      given: { date: false },
    })
    expect(parseQuickEntry("20 sunday brunch", ctx()).payee).toBe("sunday brunch")
    expect(parseQuickEntry("8.99 pizza sun", ctx())).toMatchObject({ payee: "pizza", date: "2026-12-13" })
    // Numbers are dates wherever they are.
    expect(parseQuickEntry("5 12/3 bus", ctx())).toMatchObject({ payee: "bus", date: "2026-12-03" })
  })
})

describe("parseDateWord", () => {
  it("knows today, yesterday and recent weekdays", () => {
    expect(parseDateWord("today", TODAY)).toBe(TODAY)
    expect(parseDateWord("yday", TODAY)).toBe("2026-12-16")
    expect(parseDateWord("thursday", TODAY)).toBe(TODAY)
    expect(parseDateWord("mon", TODAY)).toBe("2026-12-14")
    expect(parseDateWord("Fri", TODAY)).toBe("2026-12-11")
    expect(parseDateWord("tues", TODAY)).toBe("2026-12-15")
  })

  it("doesn't mistake ordinary words for weekdays", () => {
    expect(parseDateWord("tod", TODAY)).toBeUndefined()
    expect(parseDateWord("yest", TODAY)).toBeUndefined()
    expect(parseDateWord("month", TODAY)).toBeUndefined()
    expect(parseDateWord("sunny", TODAY)).toBeUndefined()
    expect(parseDateWord("mo", TODAY)).toBeUndefined()
  })

  it("reads numbers month first, MM/DD/YYYY", () => {
    expect(parseDateWord("12/17/2026", TODAY)).toBe("2026-12-17")
    expect(parseDateWord("4/5", TODAY)).toBe("2026-04-05")
    expect(parseDateWord("20/12", TODAY)).toBeUndefined()
  })

  it("puts a date without a year in the past, unless it's in the next week", () => {
    expect(parseDateWord("12/26", TODAY)).toBe("2025-12-26")
    expect(parseDateWord("1/5", TODAY)).toBe("2026-01-05")
    expect(parseDateWord("12/18", TODAY)).toBe("2026-12-18")
    expect(parseDateWord("12/24", TODAY)).toBe("2026-12-24")
  })

  it("reads full dates and rejects impossible ones", () => {
    expect(parseDateWord("2026-02-03", TODAY)).toBe("2026-02-03")
    expect(parseDateWord("2/3/25", TODAY)).toBe("2025-02-03")
    expect(parseDateWord("2/30", TODAY)).toBeUndefined()
    expect(parseDateWord("2026-13-01", TODAY)).toBeUndefined()
  })
})

describe("completeQuickEntry", () => {
  it("completes a payee you've used before", () => {
    expect(completeQuickEntry("12 corn", ctx())).toBe("12 Corner Market ")
    expect(completeQuickEntry("12 corner m", ctx())).toBe("12 Corner Market ")
    expect(completeQuickEntry("acme", ctx())).toBe("Acme payroll ")
  })

  it("completes categories and accounts", () => {
    expect(completeQuickEntry("12 lunch #din", ctx())).toBe("12 lunch #dining-out ")
    expect(completeQuickEntry("12 lunch @vi", ctx())).toBe("12 lunch @visa-card ")
  })

  it("has nothing to add for unknown or finished words", () => {
    expect(completeQuickEntry("12 xyz", ctx())).toBeUndefined()
    expect(completeQuickEntry("12 corner market", ctx())).toBeUndefined()
    expect(completeQuickEntry("12 corn ", ctx())).toBeUndefined()
    expect(completeQuickEntry("12", ctx())).toBeUndefined()
    expect(completeQuickEntry("", ctx())).toBeUndefined()
  })
})

describe("mergeQuickEntry", () => {
  const groceries: QuickFields = {
    type: "expense",
    amount: 85_20,
    payee: "Corner Market",
    categoryId: "cat-groceries",
    categoryReason: "history",
    date: "2026-12-10",
    accountId: "a-visa",
  }
  const merge = (line: string, base = groceries) => mergeQuickEntry(base, parseQuickEntry(line, ctx(), base.type))

  it("fills empty fields from the line", () => {
    expect(merge("12.50 corner market yesterday", emptyQuickFields(TODAY))).toEqual({
      type: "expense",
      amount: 12_50,
      payee: "Corner Market",
      categoryId: "cat-groceries",
      categoryReason: "history",
      date: "2026-12-16",
      accountId: undefined,
    })
  })

  it("changes only the amount and day when that's all the line says", () => {
    expect(merge("14 yesterday")).toEqual({ ...groceries, amount: 14_00, date: "2026-12-16" })
    expect(merge("9.99")).toEqual({ ...groceries, amount: 9_99 })
  })

  it("starts over on the category when a new payee is typed", () => {
    expect(merge("4 coffee")).toMatchObject({ payee: "coffee", categoryId: "", categoryReason: undefined })
  })

  it("takes a #category and @account from the line", () => {
    expect(merge("#shopping @checking")).toMatchObject({
      payee: "Corner Market",
      categoryId: "cat-shopping",
      categoryReason: "tag",
      accountId: "a-chk",
    })
  })

  it("switches to income and drops the expense category for a leading +", () => {
    expect(merge("+20")).toMatchObject({ type: "income", amount: 20_00, categoryId: "" })
  })

  it("stays income when a new payee is typed on income fields", () => {
    const pay = merge("2400 acme payroll", emptyQuickFields(TODAY))
    expect(merge("500 freelance logo", pay)).toMatchObject({ type: "income", payee: "freelance logo", categoryId: "" })
  })

  it("keeps income fields when only an amount is typed", () => {
    const pay = merge("2400 acme payroll", emptyQuickFields(TODAY))
    expect(merge("2500", pay)).toEqual({ ...pay, amount: 2500_00 })
  })
})
