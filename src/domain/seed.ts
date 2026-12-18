import { addMonths, currentMonth, daysInMonth, firstDay, today } from "./dates"
import type { IconKey } from "./icons"
import { toCents } from "./money"
import { materialize } from "./recurring"
import { DEMO_ACCOUNT, withDemoAccounts } from "./seed-accounts"
import { demoGoals } from "./seed-goals"
import type { BudgetData, Category, RecurringRule, Settings, Transaction } from "./types"

export const DEFAULT_SETTINGS: Settings = {
  currency: "USD",
  locale: "en-US",
  rule: { needs: 50, wants: 30, savings: 20 },
}

const cat = (
  id: string,
  name: string,
  icon: IconKey,
  type: Category["type"],
  group: Category["group"],
  budget: number,
): Category => ({ id, name, icon, type, group, defaultBudget: toCents(budget) })

export const UNCATEGORIZED = { income: "cat-other-income", expense: "cat-misc" } as const

export function defaultCategories(): Category[] {
  return [
    cat("cat-salary", "Salary", "briefcase", "income", null, 4800),
    cat("cat-side", "Side income", "wrench", "income", null, 400),
    cat(UNCATEGORIZED.income, "Other income", "coins", "income", null, 0),

    cat("cat-rent", "Rent", "home", "expense", "needs", 1550),
    cat("cat-groceries", "Groceries", "cart", "expense", "needs", 520),
    cat("cat-utilities", "Utilities", "bulb", "expense", "needs", 140),
    cat("cat-transport", "Transport", "train", "expense", "needs", 160),
    cat("cat-insurance", "Insurance", "shield", "expense", "needs", 140),
    cat("cat-phone", "Phone & internet", "wifi", "expense", "needs", 85),
    cat("cat-health", "Health", "health", "expense", "needs", 80),

    cat("cat-dining", "Dining out", "utensils", "expense", "wants", 280),
    cat("cat-entertainment", "Entertainment", "film", "expense", "wants", 120),
    cat("cat-shopping", "Shopping", "bag", "expense", "wants", 200),
    cat("cat-subscriptions", "Subscriptions", "tv", "expense", "wants", 45),
    cat("cat-travel", "Travel", "plane", "expense", "wants", 150),
    cat("cat-personal", "Personal care", "scissors", "expense", "wants", 60),
    cat(UNCATEGORIZED.expense, "Miscellaneous", "package", "expense", "wants", 50),

    cat("cat-emergency", "Emergency fund", "lifebuoy", "expense", "savings", 300),
    cat("cat-invest", "Investing", "chart", "expense", "savings", 450),
    cat("cat-debt", "Debt payoff", "card", "expense", "savings", 200),
  ]
}

/** Deterministic PRNG (mulberry32) so demo data is stable between reloads. */
function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function generateDemoData(months = 12): BudgetData {
  const random = rng(2026)
  const between = (min: number, max: number) => toCents(min + random() * (max - min))
  // Safe: the index is always within bounds for the non-empty literal arrays used below.
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(random() * arr.length)] as T

  const now = today()
  const end = currentMonth()
  const start = addMonths(end, -(months - 1))
  const startDate = firstDay(start)

  const rule = (
    id: string,
    name: string,
    amount: number,
    categoryId: string,
    frequency: RecurringRule["frequency"],
    day: number,
    type: RecurringRule["type"] = "expense",
  ): RecurringRule => ({
    id,
    name,
    amount: toCents(amount),
    type,
    categoryId,
    frequency,
    startDate: `${start}-${String(day).padStart(2, "0")}`,
    active: true,
  })

  const recurring: RecurringRule[] = [
    rule("rec-salary", "Acme Corp payroll", 4800, "cat-salary", "monthly", 1, "income"),
    rule("rec-rent", "Rent — Maple St", 1550, "cat-rent", "monthly", 1),
    rule("rec-invest", "Index fund transfer", 450, "cat-invest", "monthly", 2),
    rule("rec-emergency", "High-yield savings", 300, "cat-emergency", "monthly", 2),
    rule("rec-insurance", "Insurance premium", 138, "cat-insurance", "monthly", 5),
    rule("rec-debt", "Student loan", 200, "cat-debt", "monthly", 10),
    rule("rec-internet", "Fiber internet", 55, "cat-phone", "monthly", 12),
    rule("rec-phone", "Mobile plan", 30, "cat-phone", "monthly", 18),
    rule("rec-streaming", "Video streaming", 15.49, "cat-subscriptions", "monthly", 8),
    rule("rec-music", "Music streaming", 11.99, "cat-subscriptions", "monthly", 14),
    rule("rec-gym", "Gym membership", 39, "cat-health", "monthly", 3),
    rule("rec-transit", "Transit pass", 90, "cat-transport", "monthly", 1),
    rule("rec-cloud", "Cloud storage", 29.99, "cat-subscriptions", "yearly", 20),
  ]

  let n = 0
  const id = () => `seed-${(n++).toString(36)}`
  const transactions: Transaction[] = materialize(recurring, [], startDate, now, id)

  const variable: {
    categoryId: string
    perMonth: [number, number]
    range: [number, number]
    payees: string[]
  }[] = [
    {
      categoryId: "cat-groceries",
      perMonth: [7, 10],
      range: [28, 110],
      payees: ["Neighborhood grocer", "Organic market", "Farmers market", "Warehouse club", "Corner store"],
    },
    {
      categoryId: "cat-dining",
      perMonth: [6, 11],
      range: [9, 68],
      payees: ["Coffee shop", "Sushi bar", "Taco stand", "Noodle house", "Pizza place", "Brunch spot"],
    },
    { categoryId: "cat-transport", perMonth: [2, 5], range: [8, 32], payees: ["Rideshare", "Taxi", "Parking"] },
    {
      categoryId: "cat-entertainment",
      perMonth: [1, 4],
      range: [12, 60],
      payees: ["Cinema", "Game store", "Concert tickets", "Bowling"],
    },
    {
      categoryId: "cat-shopping",
      perMonth: [1, 4],
      range: [15, 140],
      payees: ["Online store", "Clothing store", "Furniture store", "Bookshop"],
    },
    { categoryId: "cat-personal", perMonth: [1, 2], range: [18, 45], payees: ["Barber", "Pharmacy"] },
    { categoryId: "cat-health", perMonth: [0, 2], range: [10, 60], payees: ["Pharmacy", "Dentist copay"] },
    { categoryId: "cat-utilities", perMonth: [1, 1], range: [95, 175], payees: ["City Power & Water"] },
    { categoryId: "cat-misc", perMonth: [0, 2], range: [5, 40], payees: ["Post office", "Hardware store"] },
  ]

  for (let i = 0; i < months; i++) {
    const month = addMonths(start, i)
    const days = daysInMonth(month)
    const winter = ["12", "01", "02"].includes(month.slice(5))
    for (const v of variable) {
      const count = v.perMonth[0] + Math.floor(random() * (v.perMonth[1] - v.perMonth[0] + 1))
      for (let k = 0; k < count; k++) {
        const date = `${month}-${String(1 + Math.floor(random() * days)).padStart(2, "0")}`
        if (date > now) continue
        let amount = between(...v.range)
        if (v.categoryId === "cat-utilities" && winter) amount = Math.round(amount * 1.35)
        transactions.push({
          id: id(),
          date,
          amount,
          type: "expense",
          categoryId: v.categoryId,
          payee: pick(v.payees),
          tags: [],
        })
      }
    }
    // Occasional side income and a couple of trips through the year
    if (random() < 0.55) {
      const date = `${month}-${String(10 + Math.floor(random() * 15)).padStart(2, "0")}`
      if (date <= now)
        transactions.push({
          id: id(),
          date,
          amount: between(150, 900),
          type: "income",
          categoryId: "cat-side",
          payee: pick(["Freelance design", "Craft market sales", "Tutoring"]),
          tags: ["freelance"],
        })
    }
    if (["03", "07", "08", "12"].includes(month.slice(5))) {
      const date = `${month}-${String(5 + Math.floor(random() * 15)).padStart(2, "0")}`
      if (date <= now)
        transactions.push({
          id: id(),
          date,
          amount: between(180, 620),
          type: "expense",
          categoryId: "cat-travel",
          payee: pick(["Vacation rental", "Airline", "Train tickets", "Hotel"]),
          tags: ["trip"],
        })
    }
  }

  transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

  const goals = demoGoals(end, startDate)

  const withAccounts = withDemoAccounts(transactions, recurring, start, end, now, id)

  // Lifestyle categories roll leftovers forward, so the demo shows carry-over.
  const rollover = new Set(["cat-entertainment", "cat-personal"])
  const categories = defaultCategories().map((c) => (rollover.has(c.id) ? { ...c, rolloverFrom: start } : c))

  return {
    categories,
    accounts: withAccounts.accounts,
    transfers: withAccounts.transfers,
    transactions: withAccounts.transactions,
    recurring: withAccounts.recurring,
    sources: [
      {
        id: "src-acme",
        name: "Acme Corp payroll",
        categoryId: "cat-salary",
        amount: toCents(4800),
        accountId: DEMO_ACCOUNT.checking,
      },
      { id: "src-craft", name: "Craft market sales", categoryId: "cat-side" },
      { id: "src-design", name: "Freelance design", categoryId: "cat-side" },
      { id: "src-tutoring", name: "Tutoring", categoryId: "cat-side" },
    ],
    budgets: {},
    goals,
    settings: DEFAULT_SETTINGS,
  }
}

export function emptyData(): BudgetData {
  return {
    categories: defaultCategories(),
    accounts: [],
    transfers: [],
    transactions: [],
    recurring: [],
    sources: [],
    budgets: {},
    goals: [],
    settings: DEFAULT_SETTINGS,
  }
}
