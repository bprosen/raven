export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

/** Drops keys explicitly set to `undefined` so cleared optional fields disappear. */
export const clean = <T extends object>(o: T): T =>
  // Safe: only keys whose value is `undefined` are removed, which optional fields allow.
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T

export const byDateDesc = (a: { date: string }, b: { date: string }) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)
