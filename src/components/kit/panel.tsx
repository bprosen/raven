import { ChartSpline, Table2 } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { type ComponentProps, type ReactNode, useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { rise } from "@/lib/motion"
import type { Tone } from "@/lib/nav"
import { cn } from "@/lib/utils"

interface PanelProps extends Omit<ComponentProps<typeof motion.section>, "title"> {
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  tone?: Tone
  /** Tables and lists that bring their own row rules: no gap under the title. */
  flush?: boolean
  children?: ReactNode
}

/** A section: a 1 px rule on top, an optional title row, then content. Not a card. */
export function Panel({ title, description, action, tone, flush, className, children, ...props }: PanelProps) {
  const hasHeader = title || action
  return (
    <motion.section
      variants={rise}
      className={cn("flex min-w-0 flex-col border-t border-border", tone && `tone-${tone}`, className)}
      {...props}
    >
      {hasHeader && <PanelHeader title={title} description={description} action={action} />}
      <div className={cn("flex min-w-0 flex-1 flex-col", !hasHeader && "pt-5", hasHeader && !flush && "pt-1")}>
        {children}
      </div>
    </motion.section>
  )
}

export function PanelHeader({ title, description, action }: Pick<PanelProps, "title" | "description" | "action">) {
  return (
    <header className="flex min-h-14 items-start gap-3 pt-4 pb-3">
      <div className="min-w-0 flex-1">
        {title && <h2 className="truncate text-lg leading-6 font-semibold">{title}</h2>}
        {description && (
          <p className="mt-1 text-[0.8125rem] leading-[1.125rem] text-muted-foreground text-pretty">{description}</p>
        )}
      </div>
      {action && <div className="flex shrink-0 items-center gap-1">{action}</div>}
    </header>
  )
}

/**
 * A panel holding a chart, with a switch to the same data as a table: the
 * accessible twin for screen readers and for reading exact values.
 */
export function ChartPanel({ table, children, action, ...props }: PanelProps & { table: ReactNode }) {
  const [asTable, setAsTable] = useState(false)
  const id = useId()
  return (
    <Panel
      {...props}
      action={
        <>
          {action}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-pressed={asTable}
            aria-controls={id}
            aria-label={asTable ? "Show chart" : "Show as table"}
            title={asTable ? "Show chart" : "Show as table"}
            onClick={() => setAsTable((v) => !v)}
          >
            {asTable ? <ChartSpline /> : <Table2 />}
          </Button>
        </>
      }
    >
      <div id={id} className="relative min-w-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={asTable ? "table" : "chart"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="h-full"
          >
            {asTable ? table : children}
          </motion.div>
        </AnimatePresence>
      </div>
    </Panel>
  )
}

/** Plain, compact data table used as a chart's twin. */
export function DataTable({ columns, rows }: { columns: string[]; rows: ReactNode[][] }) {
  return (
    <div className="max-h-80 overflow-auto">
      <table className="w-full text-[0.9375rem] leading-[1.3125rem]">
        <thead className="sticky top-0 bg-background">
          <tr>
            {columns.map((c, i) => (
              <th
                key={c}
                scope="col"
                className={cn(
                  "border-b border-border py-2 pr-4 text-left align-bottom text-[0.8125rem] font-medium whitespace-nowrap text-muted-foreground last:pr-0",
                  i > 0 && "text-right",
                )}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static rows derived from data order
            <tr key={i} className="border-b border-border last:border-b-0 hover:bg-muted">
              {r.map((cell, j) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed column order
                <td key={j} className={cn("h-9 py-1.5 pr-4 last:pr-0", j === 0 ? "font-medium" : "num text-right")}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
