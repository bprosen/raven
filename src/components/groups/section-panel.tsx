import { Link } from "@tanstack/react-router"
import { Archive, ListFilter, MoreHorizontal, Pencil, Plus, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { SECTION_COLOR, SECTION_LABEL, type Section, type Stats, toneStyle } from "@/components/groups/sections"
import { IconTile } from "@/components/kit/item-icon"
import { MoneyInput } from "@/components/kit/money-input"
import { Panel } from "@/components/kit/panel"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { sum } from "@/domain/calc"
import { BUDGET_GROUPS, type Category } from "@/domain/types"
import { useMoney } from "@/hooks/use-money"
import { GROUP_COLOR, GROUP_HINT, GROUP_LABEL } from "@/lib/labels"
import { UNCATEGORIZED, useBudget } from "@/store/budget-store"

export const PROTECTED = new Set<string>(Object.values(UNCATEGORIZED))

export function SectionPanel({
  section,
  categories,
  stats,
  onAdd,
  onEdit,
}: {
  section: Section
  categories: Category[]
  stats: Stats
  onAdd: () => void
  onEdit: (c: Category) => void
}) {
  const money = useMoney()
  const save = useBudget((s) => s.saveCategory)
  const income = section === "income"
  const color = SECTION_COLOR(section)

  const archive = (c: Category) => {
    save({ ...c, archived: true })
    toast(`${c.name} archived`, { action: { label: "Undo", onClick: () => save({ ...c, archived: undefined }) } })
  }

  return (
    <Panel
      id={`group-${section}`}
      flush
      className="scroll-mt-24"
      style={toneStyle(section)}
      title={
        <span className="flex items-center gap-2.5">
          <span className="size-3 rounded-full" style={{ background: color }} aria-hidden />
          {SECTION_LABEL(section)}
          <span className="num text-xs font-normal text-muted-foreground">
            {money(sum(categories.map((c) => c.defaultBudget)), { cents: false })} / mo by default
          </span>
        </span>
      }
      description={
        income ? "Where your money comes from. Expected amounts feed the zero-based plan." : GROUP_HINT[section]
      }
      action={
        <Button variant="ghost" size="sm" onClick={onAdd}>
          <Plus /> Add
        </Button>
      }
    >
      <div className="hidden grid-cols-[minmax(0,1.6fr)_9rem_7rem_7rem_6rem_5rem] gap-4 border-y border-hairline px-5 py-2 text-[0.7rem] font-medium tracking-wide text-faint uppercase md:grid">
        <span>Category</span>
        <span className="text-right">{income ? "Expected / mo" : "Default"}</span>
        <span className="text-right">This month</span>
        <span className="text-right">6-mo avg</span>
        <span className="text-right">Count</span>
        <span />
      </div>
      <ul>
        {categories.map((c) => {
          const avg = stats.averages.get(c.id) ?? 0
          const drift = !income && c.defaultBudget > 0 && avg > c.defaultBudget * 1.1
          return (
            <li
              key={c.id}
              className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 border-b border-hairline px-5 py-3 transition-colors last:border-b-0 hover:bg-muted/30 md:grid-cols-[minmax(0,1.6fr)_9rem_7rem_7rem_6rem_5rem]"
            >
              <span className="flex min-w-0 items-center gap-3 text-sm font-medium">
                <IconTile icon={c.icon} color={c.group ? GROUP_COLOR[c.group] : "var(--income)"} />
                <span className="truncate">{c.name}</span>
              </span>
              <MoneyInput
                commitOnBlur
                aria-label={`${c.name} ${income ? "expected income" : "default budget"}`}
                className="ml-auto h-9 w-32 rounded-lg"
                value={c.defaultBudget}
                onValueChange={(v) => v !== c.defaultBudget && save({ ...c, defaultBudget: v })}
              />
              <span className="num hidden text-right text-sm md:block">
                {money(stats.spent.get(c.id) ?? 0, { cents: false })}
              </span>
              <span
                className="num hidden items-center justify-end gap-1 text-right text-sm md:flex"
                style={{ color: drift ? "var(--warn)" : "var(--faint)" }}
              >
                {drift && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <TriangleAlert className="size-3.5" aria-label="Averaging over budget" />
                    </TooltipTrigger>
                    <TooltipContent>Averaging more than 10% over the default budget</TooltipContent>
                  </Tooltip>
                )}
                {money(avg, { cents: false })}
              </span>
              <span className="num hidden text-right text-sm text-faint md:block">{stats.count.get(c.id) ?? 0}</span>
              <div className="flex justify-end gap-0.5">
                <Button variant="ghost" size="icon-sm" asChild className="max-md:hidden">
                  <Link
                    to="/transactions"
                    search={{ category: c.id, scope: "all" }}
                    aria-label={`View ${c.name} transactions`}
                  >
                    <ListFilter />
                  </Link>
                </Button>
                <CategoryMenu category={c} onEdit={() => onEdit(c)} onArchive={() => archive(c)} />
              </div>
            </li>
          )
        })}
        {categories.length === 0 && (
          <li className="px-5 py-8 text-center text-sm text-muted-foreground">
            No categories yet.{" "}
            <button type="button" className="font-medium text-foreground underline underline-offset-4" onClick={onAdd}>
              Add one
            </button>
          </li>
        )}
      </ul>
    </Panel>
  )
}

export function CategoryMenu({
  category,
  onEdit,
  onArchive,
}: {
  category: Category
  onEdit: () => void
  onArchive: () => void
}) {
  const save = useBudget((s) => s.saveCategory)
  const locked = PROTECTED.has(category.id)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`${category.name} options`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil /> Edit
        </DropdownMenuItem>
        {category.type === "expense" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="eyebrow">Move to</DropdownMenuLabel>
            {BUDGET_GROUPS.filter((g) => g !== category.group).map((g) => (
              <DropdownMenuItem
                key={g}
                onSelect={() => {
                  save({ ...category, group: g })
                  toast.success(`${category.name} moved to ${GROUP_LABEL[g]}`)
                }}
              >
                <span className="size-2.5 rounded-full" style={{ background: GROUP_COLOR[g] }} aria-hidden />
                {GROUP_LABEL[g]}
              </DropdownMenuItem>
            ))}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={locked} onSelect={onArchive}>
          <Archive /> {locked ? "Archive (catch-all, locked)" : "Archive"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
