/** Ledger sort orders, keyed as they appear in the URL. */
export const SORTS = {
  newest: "Newest first",
  oldest: "Oldest first",
  largest: "Largest first",
  smallest: "Smallest first",
} as const
export type Sort = keyof typeof SORTS
export const isSort = (v: unknown): v is Sort => typeof v === "string" && v in SORTS
