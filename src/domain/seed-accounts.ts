/**
 * Demo accounts for generateDemoData: assigns demo transactions and rules to
 * accounts and adds the transfers that tie them together (card payments,
 * savings, investing, loan payments).
 */
import { addMonths, monthDiff, monthRange } from "./dates"
import { toCents } from "./money"
import type { Account, ISODate, MonthKey, RecurringRule, Transaction, Transfer } from "./types"

export const DEMO_ACCOUNT = {
  checking: "acct-checking",
  savings: "acct-savings",
  brokerage: "acct-brokerage",
  card: "acct-card",
  loan: "acct-loan",
} as const

/** Lifestyle spending goes on the card; everything else through checking. */
const ON_CARD = new Set([
  "cat-dining",
  "cat-entertainment",
  "cat-shopping",
  "cat-personal",
  "cat-travel",
  "cat-subscriptions",
])
/** These budget lines are money moved to other accounts, recorded below as transfers instead. */
const MOVED = new Set(["cat-emergency", "cat-invest", "cat-debt"])

const accountFor = (categoryId: string): string | undefined =>
  MOVED.has(categoryId) ? undefined : ON_CARD.has(categoryId) ? DEMO_ACCOUNT.card : DEMO_ACCOUNT.checking

export function withDemoAccounts(
  transactions: Transaction[],
  recurring: RecurringRule[],
  start: MonthKey,
  end: MonthKey,
  now: ISODate,
  id: () => string,
): { accounts: Account[]; transfers: Transfer[]; transactions: Transaction[]; recurring: RecurringRule[] } {
  const openedOn = `${start}-01`
  const accounts: Account[] = [
    {
      id: DEMO_ACCOUNT.checking,
      name: "Everyday checking",
      kind: "checking",
      openingBalance: toCents(2_400),
      openedOn,
    },
    { id: DEMO_ACCOUNT.savings, name: "High-yield savings", kind: "savings", openingBalance: toCents(4_600), openedOn },
    {
      id: DEMO_ACCOUNT.brokerage,
      name: "Index fund brokerage",
      kind: "investment",
      openingBalance: toCents(6_200),
      openedOn,
    },
    { id: DEMO_ACCOUNT.card, name: "Rewards card", kind: "credit", openingBalance: -toCents(380), openedOn },
    { id: DEMO_ACCOUNT.loan, name: "Student loan", kind: "loan", openingBalance: -toCents(7_000), openedOn },
  ]

  const assigned = transactions.map((t) => {
    const accountId = accountFor(t.categoryId)
    return accountId ? { ...t, accountId } : t
  })
  const rules = recurring.map((r) => {
    const accountId = accountFor(r.categoryId)
    return accountId ? { ...r, accountId } : r
  })

  const transfers: Transfer[] = []
  const add = (date: ISODate, amount: number, fromAccountId: string, toAccountId: string, note: string) => {
    if (date <= now && amount > 0) transfers.push({ id: id(), date, amount, fromAccountId, toAccountId, note })
  }
  for (const month of monthRange(end, monthDiff(start, end) + 1)) {
    add(`${month}-02`, toCents(300), DEMO_ACCOUNT.checking, DEMO_ACCOUNT.savings, "Emergency fund")
    add(`${month}-02`, toCents(450), DEMO_ACCOUNT.checking, DEMO_ACCOUNT.brokerage, "Monthly investing")
    add(`${month}-10`, toCents(200), DEMO_ACCOUNT.checking, DEMO_ACCOUNT.loan, "Loan payment")
    // Pay off last month's card spending in full.
    const prev = addMonths(month, -1)
    const owed = assigned
      .filter((t) => t.accountId === DEMO_ACCOUNT.card && t.date.startsWith(prev))
      .reduce((total, t) => total + t.amount, month === start ? toCents(380) : 0)
    add(`${month}-25`, owed, DEMO_ACCOUNT.checking, DEMO_ACCOUNT.card, "Card payment")
  }
  transfers.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

  return { accounts, transfers, transactions: assigned, recurring: rules }
}
