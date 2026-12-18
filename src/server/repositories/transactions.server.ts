/**
 * Transaction persistence. Plain async functions taking `db` first, domain
 * types in and out; input is validated by the server functions. SERVER ONLY.
 */
import { desc, eq, inArray } from "drizzle-orm"
import type { Transaction } from "@/domain/types"
import type { DB } from "../db/client.server"
import { fromTransaction, toTransaction } from "../db/mappers"
import { transactions } from "../db/schema"

/** SQLite caps bound parameters per statement; write big arrays in slices. */
const CHUNK = 200

export async function listTransactions(db: DB): Promise<Transaction[]> {
  const rows = await db.select().from(transactions).orderBy(desc(transactions.date))
  return rows.map(toTransaction)
}

/** Inserts transactions with client-generated ids. Existing ids are ignored (idempotent retries). */
export async function insertTransactions(db: DB, txs: Transaction[]) {
  if (txs.length === 0) return 0
  let inserted = 0
  await db.transaction(async (tx) => {
    for (let i = 0; i < txs.length; i += CHUNK) {
      const rows = await tx
        .insert(transactions)
        .values(txs.slice(i, i + CHUNK).map(fromTransaction))
        .onConflictDoNothing()
        .returning({ id: transactions.id })
      inserted += rows.length
    }
  })
  return inserted
}

/** `undefined` fields are left unchanged; an empty `note` or `accountId` clears it. */
export async function updateTransaction(db: DB, id: string, patch: Partial<Omit<Transaction, "id">>) {
  const { note, accountId, ...rest } = patch
  const rows = await db
    .update(transactions)
    .set({
      ...rest,
      ...(note !== undefined ? { note: note || null } : {}),
      ...(accountId !== undefined ? { accountId: accountId || null } : {}),
    })
    .where(eq(transactions.id, id))
    .returning()
  return rows[0] ? toTransaction(rows[0]) : null
}

export async function deleteTransactions(db: DB, ids: string[]) {
  if (ids.length === 0) return 0
  let deleted = 0
  await db.transaction(async (tx) => {
    for (let i = 0; i < ids.length; i += CHUNK) {
      const rows = await tx
        .delete(transactions)
        .where(inArray(transactions.id, ids.slice(i, i + CHUNK)))
        .returning({ id: transactions.id })
      deleted += rows.length
    }
  })
  return deleted
}
