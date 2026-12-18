import { createFileRoute } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { Fragment, useMemo, useState } from "react"
import { CategoryDialog, type CategoryDraft } from "@/components/dialogs/category-dialog"
import { SourceDialog, type SourceDraft } from "@/components/dialogs/source-dialog"
import { RestoreChip } from "@/components/groups/restore-chip"
import { SectionPanel } from "@/components/groups/section-panel"
import { SectionTile } from "@/components/groups/section-tile"
import { SECTIONS, type Section, type Stats } from "@/components/groups/sections"
import { SourcesPanel } from "@/components/groups/sources-panel"
import { PageHeader } from "@/components/kit/page-header"
import { Panel } from "@/components/kit/panel"
import { Stagger } from "@/components/kit/reveal"
import { STAT_STRIP } from "@/components/kit/stat"
import { Button } from "@/components/ui/button"
import { averageByCategory, budgetFor, inMonth, sum } from "@/domain/calc"
import { formatMonth } from "@/domain/dates"
import { useBudgetData } from "@/hooks/use-budget-data"
import { useLocale } from "@/hooks/use-money"
import { useBudget } from "@/store/budget-store"

export const Route = createFileRoute("/groups")({ component: GroupsPage })

function GroupsPage() {
  const data = useBudgetData()
  const month = useBudget((s) => s.month)
  const locale = useLocale()
  const [draft, setDraft] = useState<CategoryDraft | null>(null)
  const [sourceDraft, setSourceDraft] = useState<SourceDraft | null>(null)

  const stats = useMemo<Stats>(() => {
    const spent = new Map<string, number>()
    for (const t of inMonth(data.transactions, month))
      spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0) + t.amount)
    const count = new Map<string, number>()
    for (const t of data.transactions) count.set(t.categoryId, (count.get(t.categoryId) ?? 0) + 1)
    const averages = new Map([
      ...averageByCategory(data.transactions, month, 6),
      ...averageByCategory(data.transactions, month, 6, undefined, "income"),
    ])
    return { spent, count, averages }
  }, [data.transactions, month])

  const active = data.categories.filter((c) => !c.archived)
  const archived = data.categories.filter((c) => c.archived)
  const inSection = (s: Section) =>
    active.filter((c) => (s === "income" ? c.type === "income" : c.type === "expense" && c.group === s))
  const expected = sum(inSection("income").map((c) => budgetFor(data, c, month)))

  return (
    <Stagger className="grid gap-4 md:gap-5">
      <PageHeader
        title="Groups"
        meta={formatMonth(month, locale)}
        description="Sort categories into needs, wants and savings and set their default monthly amounts."
      >
        <Button variant="default" onClick={() => setDraft({})}>
          <Plus /> New category
        </Button>
      </PageHeader>

      <div className={STAT_STRIP}>
        {SECTIONS.map((s) => {
          const cats = inSection(s)
          const planned = sum(cats.map((c) => budgetFor(data, c, month)))
          const actual = sum(cats.map((c) => stats.spent.get(c.id) ?? 0))
          return (
            <SectionTile
              key={s}
              section={s}
              count={cats.length}
              planned={planned}
              actual={actual}
              share={s !== "income" && expected ? planned / expected : null}
              target={s === "income" ? null : data.settings.rule[s] / 100}
            />
          )
        })}
      </div>

      {SECTIONS.map((s) => (
        <Fragment key={s}>
          <SectionPanel
            section={s}
            categories={inSection(s)}
            stats={stats}
            onAdd={() => setDraft(s === "income" ? { type: "income" } : { type: "expense", group: s })}
            onEdit={(category) => setDraft({ category })}
          />
          {s === "income" && <SourcesPanel onEdit={setSourceDraft} />}
        </Fragment>
      ))}

      {archived.length > 0 && (
        <Panel title="Archived" description="Hidden from pickers and budgets; past transactions keep their category.">
          <div className="flex flex-wrap gap-2">
            {archived.map((c) => (
              <RestoreChip key={c.id} category={c} />
            ))}
          </div>
        </Panel>
      )}

      <CategoryDialog draft={draft} onClose={() => setDraft(null)} />
      <SourceDialog draft={sourceDraft} onClose={() => setSourceDraft(null)} />
    </Stagger>
  )
}
