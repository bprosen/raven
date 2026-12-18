import { Link, useRouterState } from "@tanstack/react-router"
import { Moon, Search, Sun } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { spring } from "@/lib/motion"
import { NAV, type NavItem, SETTINGS_NAV } from "@/lib/nav"
import { useTheme } from "@/lib/theme"
import { cn } from "@/lib/utils"
import { useUI } from "@/store/ui-store"
import { RavenMark } from "./raven-mark"

const usePathname = () => useRouterState({ select: (s) => s.location.pathname })

/** Desktop navigation: a fixed sidebar. */
export function Rail() {
  const pathname = usePathname()
  const openPalette = useUI((s) => s.setPaletteOpen)
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 border-r border-border bg-surface/60 backdrop-blur-xl lg:block">
      <nav aria-label="Main" className="flex h-full flex-col px-3 py-4">
        <Link
          to="/"
          className="mb-5 flex items-center gap-2.5 rounded-md px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RavenMark className="size-6" />
          <span className="text-[0.9375rem] font-semibold tracking-tight">Raven</span>
        </Link>

        <button
          type="button"
          onClick={() => openPalette(true)}
          className="mb-4 flex h-8 items-center gap-2 rounded-md border border-border bg-background px-2.5 text-[0.8125rem] text-muted-foreground transition-colors hover:text-foreground"
        >
          <Search className="size-3.5" aria-hidden />
          <span className="flex-1 text-left">Search</span>
          <Kbd>⌘K</Kbd>
        </button>

        <ul className="grid gap-px">
          {NAV.map((item) => (
            <RailLink key={item.to} item={item} active={pathname === item.to} />
          ))}
        </ul>

        <div className="mt-auto grid gap-px border-t border-border pt-3">
          <RailLink item={SETTINGS_NAV} active={pathname === SETTINGS_NAV.to} />
          <ThemeToggle wide />
        </div>
      </nav>
    </aside>
  )
}

function RailLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon
  return (
    <li>
      <Link
        to={item.to}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex h-8 items-center gap-2.5 rounded-md px-2 text-[0.8125rem] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          active ? "text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
        )}
      >
        {active && (
          <motion.span layoutId="rail-active" className="absolute inset-0 rounded-md bg-muted" transition={spring}>
            <span className="absolute top-1.5 bottom-1.5 left-0 w-[2px] rounded-full sheen-bg" />
          </motion.span>
        )}
        <Icon className="relative size-4" aria-hidden />
        <span className="relative">{item.label}</span>
      </Link>
    </li>
  )
}

/** Phone and tablet navigation: a tab bar along the bottom edge. */
export function MobileDock() {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between border-t border-border bg-background/85 backdrop-blur-xl px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      {[...NAV, SETTINGS_NAV].map((item) => {
        const active = pathname === item.to
        const Icon = item.icon
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-label={item.label}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative grid h-11 flex-1 place-items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active ? "text-foreground" : "text-faint",
            )}
          >
            {active && (
              <motion.span
                layoutId="dock-active"
                className="absolute top-0 h-[2px] w-6 rounded-full sheen-bg"
                transition={spring}
              />
            )}
            <Icon className="size-5" aria-hidden />
          </Link>
        )
      })}
    </nav>
  )
}

/** Dark ⇄ light theme toggle. */
export function ThemeToggle({ wide = false }: { wide?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme === "dark"
  const label = dark ? "Switch to light theme" : "Switch to dark theme"
  const button = (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={label}
      className={cn(
        "flex h-8 items-center gap-2.5 overflow-hidden rounded-md px-2 text-[0.8125rem] font-medium text-muted-foreground outline-none transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        !wide && "w-9 justify-center px-0",
      )}
    >
      <span className="relative grid size-4 place-items-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={dark ? "moon" : "sun"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute"
          >
            {dark ? <Moon className="size-4" /> : <Sun className="size-4" />}
          </motion.span>
        </AnimatePresence>
      </span>
      {wide && <span>{dark ? "Dark" : "Light"}</span>}
    </button>
  )
  if (wide) return button
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded border border-border bg-surface px-1 font-sans text-[0.6875rem] font-medium text-faint",
        className,
      )}
    >
      {children}
    </kbd>
  )
}
