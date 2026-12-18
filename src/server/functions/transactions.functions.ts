/** Transaction server functions: validate, get the db, call the repository. */
import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { idSchema, transactionPatchSchema, transactionSchema } from "@/domain/schemas"
import { getDb } from "../db/client.server"
import { deleteTransactions, insertTransactions, updateTransaction } from "../repositories/transactions.server"

export const createTransactionsFn = createServerFn({ method: "POST" })
  .validator(z.object({ transactions: z.array(transactionSchema).max(5000) }))
  .handler(async ({ data }) => {
    const db = await getDb()
    return { inserted: await insertTransactions(db, data.transactions) }
  })

export const updateTransactionFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: idSchema, patch: transactionPatchSchema }))
  .handler(async ({ data }) => {
    const db = await getDb()
    const updated = await updateTransaction(db, data.id, data.patch)
    if (!updated) throw new Error(`Transaction ${data.id} not found`)
    return updated
  })

export const deleteTransactionsFn = createServerFn({ method: "POST" })
  .validator(z.object({ ids: z.array(idSchema).max(5000) }))
  .handler(async ({ data }) => {
    const db = await getDb()
    return { deleted: await deleteTransactions(db, data.ids) }
  })
