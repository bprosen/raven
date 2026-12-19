import { Link } from "@tanstack/react-router"
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { currentMonth, formatMonth } from "@/domain/dates"
import { useLocale } from "@/hooks/use-money"
import { EASE_OUT } from "@/lib/motion"
import { useBudget, useSync } from "@/store/budget-store"
import { useUI } from "@/store/ui-store"
import { Kbd, ThemeToggle } from "./navigation"
import { RavenMark } from "./raven-mark"

export function TopBar() {
  const openTx = useUI((s) => s.openTransaction)
  const openPalette = useUI((s) => s.setPaletteOpen)
  useUnsavedWarning()
  return (
    <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 w-full max-w-[1320px] items-center gap-1 px-3 sm:gap-2 md:px-10">
        <Link to="/" className="flex items-center gap-2 pl-1 lg:hidden" aria-label="Raven home">
          <RavenMark className="size-7" />
        </Link>
        <MonthSwitcher />
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            aria-label="Search"
            onClick={() => openPalette(true)}
          >
            <Search />
          </Button>
          <div className="hidden sm:block lg:hidden">
            <ThemeToggle />
          </div>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="sm" onClick={() => openTx()} className="max-sm:size-8 max-sm:px-0">
                <Plus />
                <span className="max-sm:sr-only">Add transaction</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              Add a transaction <Kbd className="ml-1 border-background/30 bg-transparent text-background">N</Kbd>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}

/** The month every page shows. The label slides in the direction you moved. */
function MonthSwitcher() {
  const month = useBudget((s) => s.month)
  const shift = useBudget((s) => s.shiftMonth)
  const setMonth = useBudget((s) => s.setMonth)
  const locale = useLocale()
  const prev = useRef(month)
  const direction = month > prev.current ? 1 : month < prev.current ? -1 : 0
  useEffect(() => {
    prev.current = month
  }, [month])
  const isCurrent = month === currentMonth()

  return (
    <div className="flex min-w-0 items-center gap-0.5 sm:gap-1">
      <Button variant="ghost" size="icon-sm" aria-label="Previous month" onClick={() => shift(-1)}>
        <ChevronLeft />
      </Button>
      <div className="relative h-8 w-[7.5rem] overflow-hidden text-center" aria-live="polite">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.span
            key={month}
            custom={direction}
            variants={{
              enter: (d: number) => ({ x: d * 8, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d * -8, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="absolute inset-0 grid place-items-center"
          >
            <span className="text-sm font-semibold whitespace-nowrap">{formatMonth(month, locale)}</span>
          </motion.span>
        </AnimatePresence>
      </div>
      <Button variant="ghost" size="icon-sm" aria-label="Next month" onClick={() => shift(1)}>
        <ChevronRight />
      </Button>
      <AnimatePresence>
        {!isCurrent && (
          <motion.div
            className="max-sm:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <Button variant="outline" size="xs" onClick={() => setMonth(currentMonth())}>
              Today
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Warn before closing the tab while writes are still in flight. */
function useUnsavedWarning() {
  const pending = useSync((s) => s.pending)
  useEffect(() => {
    if (pending === 0) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [pending])
}
