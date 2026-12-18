import { lastDay } from "./dates"
import type { Account, AccountKind, Cents, ISODate, MonthKey, Transaction, Transfer } from "./types"

export const LIABILITY_KINDS: readonly AccountKind[] = ["credit", "loan"]
export const isLiability = (kind: AccountKind) => LIABILITY_KINDS.includes(kind)

export const ACCOUNT_KIND_LABEL: Record<AccountKind, string> = {
  checking: "Checking",
  savings: "Savings",
  cash: "Cash",
  investment: "Investment",
  credit: "Credit card",
  loan: "Loan",
}

type Activity = { transactions: readonly Transaction[]; transfers: readonly Transfer[] }

/**
 * An account's signed balance at the end of `date` (or everything recorded,
 * without a date). Debts come out negative.
 */
export function balanceOf(account: Account, { transactions, transfers }: Activity, date?: ISODate): Cents {
  const counts = (d: ISODate) => date === undefined || d <= date
  let balance = date === undefined || account.openedOn <= date ? account.openingBalance : 0
  for (const t of transactions) {
    if (t.accountId !== account.id || !counts(t.date)) continue
    balance += t.type === "income" ? t.amount : -t.amount
  }
  for (const t of transfers) {
    if (!counts(t.date)) continue
    if (t.toAccountId === account.id) balance += t.amount
    if (t.fromAccountId === account.id) balance -= t.amount
  }
  return balance
}

export interface NetWorth {
  assets: Cents
  /** Total owed, as a positive number. */
  liabilities: Cents
  netWorth: Cents
}

/** What you own minus what you owe, across accounts that aren't archived. */
export function netWorth(accounts: readonly Account[], activity: Activity, date?: ISODate): NetWorth {
  let assets = 0
  let liabilities = 0
  for (const a of accounts) {
    if (a.archived) continue
    const balance = balanceOf(a, activity, date)
    // A card in credit counts as an asset; an overdrawn checking account as a debt.
    if (balance >= 0) assets += balance
    else liabilities -= balance
  }
  return { assets, liabilities, netWorth: assets - liabilities }
}

export interface NetWorthPoint extends NetWorth {
  month: MonthKey
}

/** Net worth at the end of each month (or today, for the current month). */
export function netWorthSeries(
  accounts: readonly Account[],
  activity: Activity,
  months: readonly MonthKey[],
  today: ISODate,
): NetWorthPoint[] {
  return months.map((month) => {
    const end = lastDay(month)
    return { month, ...netWorth(accounts, activity, end < today ? end : today) }
  })
}

/** Turns an amount typed as "owed" into a signed balance for debt accounts. */
export const signedOpening = (kind: AccountKind, typed: Cents) => (isLiability(kind) ? -Math.abs(typed) : typed)
