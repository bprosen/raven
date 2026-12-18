/**
 * Split purchases: one payment divided across categories. Each part is stored
 * as its own transaction sharing a `splitId`, so all budget math works on
 * parts unchanged.
 */
import type { Cents, Transaction } from "./types"

export interface SplitPart {
  categoryId: string
  amount: Cents
}

/** The parts of a split, or just the transaction itself when it isn't one. */
export function splitGroup(
  transactions: readonly Transaction[],
  tx: Pick<Transaction, "id" | "splitId">,
): Transaction[] {
  if (!tx.splitId) return transactions.filter((t) => t.id === tx.id)
  return transactions.filter((t) => t.splitId === tx.splitId)
}

/** What's left to assign (negative when the parts add up to more than the total). */
export const splitRemainder = (total: Cents, parts: readonly SplitPart[]) =>
  total - parts.reduce((sum, p) => sum + p.amount, 0)

/** A split is complete when every part has an amount and they add up to the total exactly. */
export const splitIsComplete = (total: Cents, parts: readonly SplitPart[]) =>
  parts.length >= 2 && parts.every((p) => p.amount > 0) && splitRemainder(total, parts) === 0
