import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Search, X } from "lucide-react"
import { useMemo, useState } from "react"
import { AccountSelect } from "@/components/kit/account-select"
import { CategorySelect } from "@/components/kit/category-select"
import { PageHeader } from "@/components/kit/page-header"
import { Panel } from "@/components/kit/panel"
import { Stagger } from "@/components/kit/reveal"
import { Segmented } from "@/components/kit/segmented"
import { BulkBar } from "@/components/transactions/bulk-bar"
import { Figure } from "@/components/transactions/figure"
import { Ledger, type Row } from "@/components/transactions/ledger"
import { QuickAdd } from "@/components/transactions/quick-add"
import { isSort, SORTS, type Sort } from "@/components/transactions/sorts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { categoryMap } from "@/domain/calc"
import { formatMonth, monthOf } from "@/domain/dates"
import type { TxType } from "@/domain/types"
import { useLocale } from "@/hooks/use-money"
import { useBudget } from "@/store/budget-store"

/** Filters live in the URL so views are linkable (e.g. from a budget row). */
interface TxSearch {
  q?: string
  type?: TxType
  category?: string
  account?: string
  scope?: "month" | "all"
  sort?: Sort
}

export const Route = createFileRoute("/transactions")({
  validateSearch: (s: Record<string, unknown>): TxSearch => ({
    q: typeof s.q === "string" && s.q ? s.q : undefined,
    type: s.type === "income" || s.type === "expense" ? s.type : undefined,
    category: typeof s.category === "string" && s.category ? s.category : undefined,
    account: typeof s.account === "string" && s.account ? s.account : undefined,
    scope: s.scope === "all" ? "all" : undefined,
    sort: isSort(s.sort) && s.sort !== "newest" ? s.sort : undefined,
  }),
  component: TransactionsPage,
})

const PAGE = 60

function TransactionsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const setSearch = (patch: Partial<TxSearch>) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })

  const transactions = useBudget((s) => s.transactions)
  const categories = useBudget((s) => s.categories)
  const accounts = useBudget((s) => s.accounts)
  const month = useBudget((s) => s.month)
  const locale = useLocale()
  const scope = search.scope ?? "month"
  const sort = search.sort ?? "newest"
  const [limit, setLimit] = useState(PAGE)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())

  const rows = useMemo<Row[]>(() => {
    const cats = categoryMap(categories)
    const q = search.q?.toLowerCase().trim()
    const out = transactions
      .filter((t) => scope === "all" || monthOf(t.date) === month)
      .filter((t) => !search.type || t.type === search.type)
      .filter((t) => !search.category || t.categoryId === search.category)
      .filter((t) => !search.account || t.accountId === search.account)
      .filter((t) => {
        if (!q) return true
        const cat = cats.get(t.categoryId)?.name ?? ""
        return [t.payee, t.note ?? "", cat, ...t.tags].some((f) => f.toLowerCase().includes(q))
      })
      .map((t) => ({ ...t, category: cats.get(t.categoryId), account: accounts.find((a) => a.id === t.accountId) }))
    // The store keeps transactions newest-first already.
    if (sort === "oldest") out.reverse()
    else if (sort === "largest") out.sort((a, b) => b.amount - a.amount)
    else if (sort === "smallest") out.sort((a, b) => a.amount - b.amount)
    return out
  }, [transactions, categories, accounts, month, scope, search.q, search.type, search.category, search.account, sort])

  const visible = rows.slice(0, limit)
  const byDay = sort === "newest" || sort === "oldest"
  const income = rows.filter((r) => r.type === "income").reduce((a, r) => a + r.amount, 0)
  const outflow = rows.filter((r) => r.type === "expense").reduce((a, r) => a + r.amount, 0)
  const filtered = Boolean(search.q || search.type || search.category || search.account)
  const hasAccounts = accounts.length > 0

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <Stagger className="grid gap-4 md:gap-5">
      <PageHeader title="Transactions" meta={scope === "all" ? "All time" : formatMonth(month, locale)} />

      <QuickAdd />

      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border shadow-(--card-shadow)">
        <Figure label="Money in" value={income} />
        <Figure label="Money out" value={outflow} />
        <Figure label={`Net · ${rows.length} transactions`} value={income - outflow} signed />
      </div>

      <div className="relative z-10">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-8 pl-9"
              placeholder="Payee, note, tag, category…"
              aria-label="Search transactions"
              value={search.q ?? ""}
              onChange={(e) => {
                setLimit(PAGE)
                setSearch({ q: e.target.value || undefined })
              }}
            />
          </div>
          <Segmented
            ariaLabel="Type"
            size="sm"
            value={search.type ?? "all"}
            onChange={(v) => setSearch({ type: v === "all" ? undefined : v })}
            options={[
              { value: "all", label: "All" },
              { value: "expense", label: "Out" },
              { value: "income", label: "In" },
            ]}
          />
          <div className="flex items-center gap-1">
            <CategorySelect
              className="h-8 w-48"
              placeholder="Any category"
              value={search.category ?? null}
              type={search.type}
              onChange={(v) => setSearch({ category: v })}
            />
            {search.category && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Clear category"
                onClick={() => setSearch({ category: undefined })}
              >
                <X />
              </Button>
            )}
          </div>
          {hasAccounts && (
            <AccountSelect
              className="h-8 w-44"
              noneLabel="Any account"
              value={search.account}
              onChange={(v) => setSearch({ account: v })}
            />
          )}
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <Select
              value={sort}
              onValueChange={(v) => isSort(v) && setSearch({ sort: v === "newest" ? undefined : v })}
            >
              <SelectTrigger size="sm" className="w-36" aria-label="Sort">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SORTS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Segmented
              ariaLabel="Period"
              size="sm"
              value={scope}
              onChange={(v) => {
                setLimit(PAGE)
                setSearch({ scope: v === "all" ? "all" : undefined })
              }}
              options={[
                { value: "month", label: "This month" },
                { value: "all", label: "All time" },
              ]}
            />
          </div>
        </div>
      </div>

      <Panel flush>
        {rows.length === 0 ? (
          <div className="grid place-items-center gap-2 py-20 text-center">
            <span className="text-sm font-semibold">No transactions</span>
            <p className="text-sm text-muted-foreground">
              {filtered ? "No transactions match these filters." : "No transactions this month yet."}
            </p>
            {filtered && (
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => setSearch({ q: undefined, type: undefined, category: undefined, account: undefined })}
              >
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <Ledger rows={visible} byDay={byDay} selected={selected} onToggle={toggle} />
        )}
        {rows.length > limit && (
          <div className="border-t border-hairline p-3 text-center">
            <Button variant="ghost" onClick={() => setLimit((l) => l + PAGE)}>
              Show {Math.min(PAGE, rows.length - limit)} more · {rows.length - limit} left
            </Button>
          </div>
        )}
      </Panel>

      <BulkBar selected={selected} onDone={() => setSelected(new Set())} />
    </Stagger>
  )
}
