/**
 * Renders the real app (route tree, shell, dialogs) at a URL with an
 * in-memory history and a hydrated store. Server functions are mocked for
 * every test in src/test/mock-server.ts.
 */
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { addDays, currentMonth, firstDay, today } from "@/domain/dates"
import { emptyData } from "@/domain/seed"
import type { BudgetData } from "@/domain/types"
import { Route as RootRoute } from "@/routes/__root"
import { routeTree } from "@/routeTree.gen"
import { memoryBackend } from "@/store/backend"
import { setBackend, useBudget, whenSaved } from "@/store/budget-store"
import { useUI } from "@/store/ui-store"

/** A small, fully known dataset dated relative to today. */
export function fixture(): BudgetData {
  const now = today()
  const start = firstDay(currentMonth())
  return {
    ...emptyData(),
    transactions: [
      {
        id: "t-pay",
        date: start,
        amount: 4000_00,
        type: "income",
        categoryId: "cat-salary",
        payee: "Acme payroll",
        tags: [],
      },
      {
        id: "t-rent",
        date: start,
        amount: 1500_00,
        type: "expense",
        categoryId: "cat-rent",
        payee: "Landlord",
        tags: [],
      },
      {
        id: "t-sushi",
        date: now,
        amount: 42_50,
        type: "expense",
        categoryId: "cat-dining",
        payee: "Sushi bar",
        note: "team lunch",
        tags: ["work"],
      },
      {
        id: "t-food",
        date: now,
        amount: 85_20,
        type: "expense",
        categoryId: "cat-groceries",
        payee: "Corner market",
        tags: [],
      },
    ],
    sources: [{ id: "s-acme", name: "Acme payroll", categoryId: "cat-salary", amount: 4000_00 }],
    recurring: [
      {
        id: "r-gym",
        name: "Gym membership",
        amount: 39_00,
        type: "expense",
        categoryId: "cat-personal",
        frequency: "monthly",
        startDate: addDays(now, 3),
        active: true,
      },
    ],
    goals: [
      {
        id: "g-trip",
        name: "Japan trip",
        icon: "map",
        color: "rose",
        target: 4000_00,
        saved: 1000_00,
        startDate: start,
      },
    ],
  }
}

/**
 * The root route's shell renders <html> and <body>, which React 19 binds to
 * the real document elements. Inside a test container that makes <body> both
 * an ancestor and a descendant of the React root and hangs pointer events, so
 * tests render the app without the document shell.
 */
function TestShell({ children }: { children: ReactNode }) {
  return <>{children}</>
}
// The root route's options carry shellComponent at runtime, though its declared type doesn't list it.
Object.assign(RootRoute.options, { shellComponent: TestShell })

export async function renderApp(path: string, data: BudgetData = fixture()) {
  await whenSaved()
  setBackend(memoryBackend)
  useBudget.getState().hydrate(data)
  useBudget.getState().setMonth(currentMonth())
  useUI.setState({ txDialog: { open: false, draft: {} }, paletteOpen: false })

  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) })
  const user = userEvent.setup()
  const view = render(<RouterProvider router={router} />)
  await screen.findByRole("heading", { level: 1 })
  return { ...view, router, user }
}
