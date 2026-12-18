import { ChartSpline, Table2 } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { type ComponentProps, type PointerEvent, type ReactNode, useCallback, useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { rise } from "@/lib/motion"
import type { Tone } from "@/lib/nav"
import { cn } from "@/lib/utils"

/** Moves the hover light (see `.spotlight` in index.css) without re-rendering. */
export function useSpotlight() {
  return useCallback((e: PointerEvent<HTMLElement>) => {
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    el.style.setProperty("--mx", `${e.clientX - r.left}px`)
    el.style.setProperty("--my", `${e.clientY - r.top}px`)
  }, [])
}

interface PanelProps extends Omit<ComponentProps<typeof motion.section>, "title"> {
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  tone?: Tone
  /** Remove body padding (for edge-to-edge tables and lists). */
  flush?: boolean
  children?: ReactNode
}

/** The basic surface: a solid card with an optional title row. */
export function Panel({ title, description, action, tone, flush, className, children, ...props }: PanelProps) {
  const hasHeader = title || action
  const onPointerMove = useSpotlight()
  return (
    <motion.section
      variants={rise}
      onPointerMove={onPointerMove}
      className={cn("surface spotlight flex min-w-0 flex-col rounded-xl", tone && `tone-${tone}`, className)}
      {...props}
    >
      {hasHeader && <PanelHeader title={title} description={description} action={action} />}
      <div className={cn("flex min-w-0 flex-1 flex-col", !flush && "px-5 pb-5", !hasHeader && !flush && "pt-5")}>
        {children}
      </div>
    </motion.section>
  )
}

export function PanelHeader({ title, description, action }: Pick<PanelProps, "title" | "description" | "action">) {
  return (
    <header className="flex min-h-14 items-start gap-3 px-5 pt-4 pb-3">
      <div className="min-w-0 flex-1">
        {title && <h2 className="truncate text-sm font-semibold">{title}</h2>}
        {description && <p className="mt-0.5 text-xs text-muted-foreground text-pretty">{description}</p>}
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
    <div className="max-h-80 overflow-auto rounded-xl border border-hairline">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface">
          <tr>
            {columns.map((c, i) => (
              <th
                key={c}
                scope="col"
                className={cn("px-3 py-2 text-left text-xs font-medium text-muted-foreground", i > 0 && "text-right")}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static rows derived from data order
            <tr key={i} className="border-t border-hairline">
              {r.map((cell, j) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed column order
                <td key={j} className={cn("px-3 py-1.5", j > 0 && "num text-right")}>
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
