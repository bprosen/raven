import { createFileRoute } from "@tanstack/react-router"
import { PageHeader } from "@/components/kit/page-header"
import { Panel } from "@/components/kit/panel"
import { Stagger } from "@/components/kit/reveal"
import { DataPanel } from "@/components/settings/data-panel"
import { RulePanel } from "@/components/settings/rule-panel"
import { ThemePicker } from "@/components/settings/theme-picker"
import { Kbd } from "@/components/shell/navigation"
import { formatMoney } from "@/domain/money"
import { useBudget } from "@/store/budget-store"

export const Route = createFileRoute("/settings")({ component: SettingsPage })

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["⌘", "K"], label: "Search, jump, run actions" },
  { keys: ["N"], label: "New transaction" },
  { keys: ["A"], label: "Quick add" },
  { keys: ["["], label: "Previous month" },
  { keys: ["]"], label: "Next month" },
  { keys: ["esc"], label: "Close any dialog" },
]

function SettingsPage() {
  const settings = useBudget((s) => s.settings)
  return (
    <Stagger className="grid max-w-4xl gap-4 md:gap-5">
      <PageHeader title="Settings" />

      <Panel tone="rose" title="Theme" description="Light, dark, or follow your system setting.">
        <ThemePicker />
        <p className="mt-4 text-xs text-muted-foreground">
          Currency <span className="font-medium text-foreground">{settings.currency}</span> · amounts look like{" "}
          <span className="num font-medium text-foreground">
            {formatMoney(123456, { currency: settings.currency, locale: settings.locale })}
          </span>
        </p>
      </Panel>

      <RulePanel />

      <div className="grid gap-4 md:grid-cols-2 md:gap-5">
        <Panel tone="violet" title="Keyboard shortcuts">
          <dl className="grid gap-2.5 text-sm">
            {SHORTCUTS.map(({ keys, label }) => (
              <div key={label} className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="flex gap-1">
                  {keys.map((k) => (
                    <Kbd key={k}>{k}</Kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
        <DataPanel />
      </div>
    </Stagger>
  )
}
