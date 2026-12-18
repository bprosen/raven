import {
  createRootRoute,
  type ErrorComponentProps,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  useRouterState,
} from "@tanstack/react-router"
import { MotionConfig, motion } from "motion/react"
import type { ReactNode } from "react"
import { TransactionDialog } from "@/components/dialogs/transaction-dialog"
import { Backdrop } from "@/components/shell/backdrop"
import { CommandPalette } from "@/components/shell/command-palette"
import { MobileDock, Rail } from "@/components/shell/navigation"
import { FAVICON } from "@/components/shell/raven-mark"
import { useShortcuts } from "@/components/shell/shortcuts"
import { TopBar } from "@/components/shell/top-bar"
import { ThemeProvider } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import appCss from "@/index.css?url"
import { themeScript } from "@/lib/theme"
import { getBudgetData } from "@/server/functions/budget-data.functions"
import { setBackend, useBudget } from "@/store/budget-store"
import { serverBackend } from "@/store/server-backend"

// Persist store changes through TanStack Start server functions.
setBackend(serverBackend)

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Raven · Budget" },
      { name: "description", content: "Personal budgeting." },
      { name: "theme-color", content: "#121220" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: FAVICON },
    ],
  }),
  // Load the whole dataset once; afterwards the client store is the source of
  // truth and syncs each change back in order (see src/store/budget-store.ts).
  loader: async () => {
    if (!useBudget.getState().hydrated) useBudget.getState().hydrate(await getBudgetData())
  },
  shellComponent: RootDocument,
  pendingComponent: Splash,
  pendingMinMs: 200,
  errorComponent: LoadError,
  component: RootLayout,
  notFoundComponent: NotFound,
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, first-paint theme script */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function RootLayout() {
  useShortcuts()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={250}>
          <Backdrop />
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
          >
            Skip to content
          </a>
          <div className="flex min-h-dvh">
            <Rail />
            <div className="flex min-w-0 flex-1 flex-col">
              <TopBar />
              <main id="main" className="mx-auto w-full max-w-[1320px] flex-1 px-3 pt-6 pb-24 md:px-8 md:pt-8 lg:pb-16">
                {/* Re-keyed per page so every page plays its entrance. */}
                <motion.div
                  key={pathname}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.15 }}
                >
                  <Outlet />
                </motion.div>
              </main>
            </div>
          </div>
          <MobileDock />
          <TransactionDialog />
          <CommandPalette />
          <Toaster position="bottom-right" offset={{ bottom: 24, right: 24 }} mobileOffset={{ bottom: 88 }} />
        </TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  )
}

function Splash() {
  return (
    <div className="grid h-dvh place-items-center text-sm text-muted-foreground" role="status">
      Loading…
    </div>
  )
}

function NotFound() {
  return (
    <div className="grid min-h-[50vh] place-items-center text-center">
      <div className="grid justify-items-center gap-3">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="text-xl font-semibold">Page not found</h1>
        <Button asChild variant="outline" size="sm">
          <Link to="/">Back to overview</Link>
        </Button>
      </div>
    </div>
  )
}

function LoadError({ error, reset }: ErrorComponentProps) {
  return (
    <div className="grid h-dvh place-items-center p-6">
      <div className="surface grid max-w-lg gap-3 rounded-xl p-6 text-sm">
        <h1 className="text-lg font-semibold">Couldn't load your data</h1>
        <p className="text-muted-foreground">
          The server or database didn't respond. Check <code className="font-mono">DATABASE_URL</code> in{" "}
          <code className="font-mono">.env</code> and the terminal running <code className="font-mono">pnpm dev</code>.
        </p>
        <pre className="overflow-auto rounded-xl bg-muted p-3 font-mono text-xs">
          {error instanceof Error ? error.message : String(error)}
        </pre>
        <Button className="justify-self-start" onClick={reset}>
          Try again
        </Button>
      </div>
    </div>
  )
}
