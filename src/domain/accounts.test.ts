import { describe, expect, it } from "vitest"
import { balanceOf, isLiability, netWorth, netWorthSeries, signedOpening } from "./accounts"
import { generateDemoData } from "./seed"
import type { Account, Transaction, Transfer } from "./types"

const checking: Account = {
  id: "chk",
  name: "Checking",
  kind: "checking",
  openingBalance: 1000_00,
  openedOn: "2026-10-01",
}
const card: Account = { id: "card", name: "Card", kind: "credit", openingBalance: -200_00, openedOn: "2026-10-01" }

const tx = (id: string, date: string, amount: number, type: Transaction["type"], accountId?: string): Transaction => ({
  id,
  date,
  amount,
  type,
  categoryId: "c",
  payee: "",
  tags: [],
  ...(accountId ? { accountId } : {}),
})

const transactions = [
  tx("pay", "2026-10-01", 3000_00, "income", "chk"),
  tx("rent", "2026-10-02", 1500_00, "expense", "chk"),
  tx("food", "2026-10-15", 120_00, "expense", "card"),
  tx("cash", "2026-10-16", 50_00, "expense"), // no account: doesn't move any balance
  tx("nov", "2026-11-03", 80_00, "expense", "card"),
]
const transfers: Transfer[] = [
  { id: "pay-card", date: "2026-10-25", amount: 320_00, fromAccountId: "chk", toAccountId: "card" },
]
const activity = { transactions, transfers }

describe("accounts", () => {
  it("works out a balance from the opening balance, income, spending and transfers", () => {
    expect(balanceOf(checking, activity)).toBe(1000_00 + 3000_00 - 1500_00 - 320_00)
    expect(balanceOf(card, activity)).toBe(-200_00 - 120_00 + 320_00 - 80_00)
  })

  it("works out a balance as of a date", () => {
    expect(balanceOf(card, activity, "2026-10-20")).toBe(-320_00)
    expect(balanceOf(card, activity, "2026-10-31")).toBe(0)
    expect(balanceOf(checking, activity, "2026-09-30")).toBe(0) // not opened yet
  })

  it("adds assets and subtracts debts for net worth, skipping archived accounts", () => {
    const loan: Account = { id: "loan", name: "Loan", kind: "loan", openingBalance: -5000_00, openedOn: "2026-10-01" }
    const old: Account = { ...checking, id: "old", archived: true }
    expect(netWorth([checking, card, loan, old], activity)).toEqual({
      assets: 2180_00,
      liabilities: 80_00 + 5000_00,
      netWorth: 2180_00 - 5080_00,
    })
  })

  it("counts an overdrawn asset as a debt and a card in credit as an asset", () => {
    const overdrawn = { ...checking, openingBalance: -50_00 }
    const inCredit = { ...card, openingBalance: 30_00 }
    expect(netWorth([overdrawn, inCredit], { transactions: [], transfers: [] })).toEqual({
      assets: 30_00,
      liabilities: 50_00,
      netWorth: -20_00,
    })
  })

  it("tracks net worth at each month end, stopping at today", () => {
    const series = netWorthSeries([checking, card], activity, ["2026-10", "2026-11"], "2026-11-05")
    expect(series.map((p) => [p.month, p.netWorth])).toEqual([
      ["2026-10", 2180_00 + 0],
      ["2026-11", 2180_00 - 80_00],
    ])
  })

  it("treats credit cards and loans as debts", () => {
    expect(isLiability("credit")).toBe(true)
    expect(isLiability("loan")).toBe(true)
    expect(isLiability("savings")).toBe(false)
    expect(signedOpening("loan", 900_00)).toBe(-900_00)
    expect(signedOpening("checking", 900_00)).toBe(900_00)
  })

  it("demo data pays the card off every month and grows net worth", () => {
    const demo = generateDemoData()
    const cardAccount = demo.accounts.find((a) => a.kind === "credit")
    if (!cardAccount) throw new Error("demo card")
    const months = [...new Set(demo.transactions.map((t) => t.date.slice(0, 7)))].sort()
    const series = netWorthSeries(demo.accounts, demo, months, "9999-12-31")
    expect(series.at(-1)?.netWorth).toBeGreaterThan(series[0]?.netWorth ?? 0)
    expect(demo.transfers.every((t) => t.fromAccountId !== t.toAccountId)).toBe(true)
  })
})
