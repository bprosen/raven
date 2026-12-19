import { useNavigate } from "@tanstack/react-router"
import { Command } from "cmdk"
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  type LucideIcon,
  Moon,
  Plus,
  Receipt,
  Search,
  Sun,
  Zap,
} from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { PaletteItem } from "@/components/shell/palette-item"
import { useOpenQuickAdd } from "@/components/transactions/use-quick-add"
import { categoryMap } from "@/domain/calc"
import { currentMonth, formatDate } from "@/domain/dates"
import { useLocale, useMoney } from "@/hooks/use-money"
import { ALL_NAV } from "@/lib/nav"
import { useTheme } from "@/lib/theme"
import { useBudget } from "@/store/budget-store"
import { useUI } from "@/store/ui-store"
import { Kbd } from "./navigation"

const MAX_TX_RESULTS = 6

/** ⌘K: jump to a page, run an action, or find a transaction by payee, note, tag or category. */
export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen)
  const setOpen = useUI((s) => s.setPaletteOpen)
  const openTx = useUI((s) => s.openTransaction)
  const navigate = useNavigate()
  const openQuickAdd = useOpenQuickAdd()
  const content = useRef<HTMLDivElement>(null)
  const { resolvedTheme, setTheme } = useTheme()
  const transactions = useBudget((s) => s.transactions)
  const categories = useBudget((s) => s.categories)
  const month = useBudget((s) => s.month)
  const shift = useBudget((s) => s.shiftMonth)
  const setMonth = useBudget((s) => s.setMonth)
  const postRecurring = useBudget((s) => s.postRecurring)
  const money = useMoney()
  const locale = useLocale()
  const [query, setQuery] = useState("")

  useEffect(() => {
    if (!open) setQuery("")
  }, [open])

  const q = query.trim().toLowerCase()
  const matches = (...fields: string[]) => !q || fields.some((f) => f.toLowerCase().includes(q))

  const txResults = useMemo(() => {
    if (q.length < 2) return []
    const cats = categoryMap(categories)
    const out = []
    for (const t of transactions) {
      const cat = cats.get(t.categoryId)
      if ([t.payee, t.note ?? "", cat?.name ?? "", ...t.tags].some((f) => f.toLowerCase().includes(q))) {
        out.push({ tx: t, category: cat })
        if (out.length >= MAX_TX_RESULTS) break
      }
    }
    return out
  }, [q, transactions, categories])

  const run = (fn: () => void) => () => {
    setOpen(false)
    fn()
  }

  const pages = ALL_NAV.filter((n) => matches(n.label, n.hint))
  const actions: { id: string; label: string; hint: string; icon: LucideIcon; shortcut?: string; run: () => void }[] = [
    {
      id: "new-tx",
      label: "New transaction",
      hint: "Record money in or out",
      icon: Plus,
      shortcut: "N",
      run: () => openTx(),
    },
    {
      id: "quick-add",
      label: "Quick add",
      hint: "Type transactions one line at a time",
      icon: Zap,
      shortcut: "A",
      run: openQuickAdd,
    },
    {
      id: "post",
      label: "Post due recurring",
      hint: "Turn this month's due bills and paychecks into transactions",
      icon: CalendarCheck,
      run: () => {
        const n = postRecurring(month)
        toast.success(n ? `Posted ${n} transaction${n === 1 ? "" : "s"}` : "Nothing due to post")
      },
    },
    {
      id: "prev",
      label: "Previous month",
      hint: "Step back a month",
      icon: ChevronLeft,
      shortcut: "[",
      run: () => shift(-1),
    },
    {
      id: "next",
      label: "Next month",
      hint: "Step forward a month",
      icon: ChevronRight,
      shortcut: "]",
      run: () => shift(1),
    },
    {
      id: "today",
      label: "This month",
      hint: "Jump back to today",
      icon: CalendarCheck,
      run: () => setMonth(currentMonth()),
    },
    {
      id: "theme",
      label: resolvedTheme === "dark" ? "Switch to Dawn" : "Switch to Night",
      hint: resolvedTheme === "dark" ? "Light theme" : "Dark theme",
      icon: resolvedTheme === "dark" ? Sun : Moon,
      run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
    },
  ].filter((a) => matches(a.label, a.hint))

  const empty = pages.length === 0 && actions.length === 0 && txResults.length === 0

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background/50 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          ref={content}
          // An action that moved focus elsewhere (the quick-add line, a dialog) keeps it.
          onCloseAutoFocus={(e) => {
            const active = document.activeElement
            if (active && active !== document.body && !content.current?.contains(active)) e.preventDefault()
          }}
          className="fixed top-[12vh] left-1/2 z-50 w-[min(560px,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-popover shadow-(--overlay-shadow) outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-[0.97] data-open:slide-in-from-top-2 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-[0.98]"
        >
          <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
          <Command shouldFilter={false} loop className="bg-popover">
            <div className="flex items-center gap-3 border-b border-hairline px-4">
              <Search className="size-4 text-muted-foreground" aria-hidden />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search pages, actions, transactions…"
                className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
              />
              <Kbd>esc</Kbd>
            </div>
            <Command.List className="max-h-[min(60vh,440px)] overflow-y-auto overscroll-contain p-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-faint">
              {empty && (
                <div className="grid place-items-center gap-1 py-12 text-center text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">No results</span>
                  Try a payee, a category or a page name.
                </div>
              )}
              {pages.length > 0 && (
                <Command.Group heading="Go to">
                  {pages.map((p) => (
                    <PaletteItem
                      key={p.to}
                      value={`page-${p.to}`}
                      icon={p.icon}
                      tone={p.tone}
                      label={p.label}
                      hint={p.hint}
                      onSelect={run(() => navigate({ to: p.to }))}
                    />
                  ))}
                </Command.Group>
              )}
              {actions.length > 0 && (
                <Command.Group heading="Actions">
                  {actions.map((a) => (
                    <PaletteItem
                      key={a.id}
                      value={`action-${a.id}`}
                      icon={a.icon}
                      label={a.label}
                      hint={a.hint}
                      trailing={a.shortcut && <Kbd>{a.shortcut}</Kbd>}
                      onSelect={run(a.run)}
                    />
                  ))}
                </Command.Group>
              )}
              {txResults.length > 0 && (
                <Command.Group heading="Transactions">
                  {txResults.map(({ tx, category }) => (
                    <PaletteItem
                      key={tx.id}
                      value={`tx-${tx.id}`}
                      icon={Receipt}
                      label={tx.payee || category?.name || "Transaction"}
                      hint={`${formatDate(tx.date, locale)} · ${category?.name ?? "Uncategorized"}`}
                      trailing={
                        <span
                          className="num text-sm font-medium"
                          style={{ color: tx.type === "income" ? "var(--good)" : undefined }}
                        >
                          {tx.type === "income" ? "+" : "−"}
                          {money(tx.amount)}
                        </span>
                      }
                      onSelect={run(() => openTx(tx))}
                    />
                  ))}
                </Command.Group>
              )}
            </Command.List>
            <div className="flex items-center gap-4 border-t border-hairline px-4 py-2.5 text-[0.7rem] text-faint">
              <span className="inline-flex items-center gap-1.5">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> move
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Kbd>
                  <CornerDownLeft className="size-3" />
                </Kbd>{" "}
                open
              </span>
            </div>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
