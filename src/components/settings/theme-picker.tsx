import { Monitor, Moon, Sun } from "lucide-react"
import { type Theme, useTheme } from "@/lib/theme"
import { cn } from "@/lib/utils"

export const THEMES: { value: Theme; label: string; icon: typeof Moon; preview: string }[] = [
  { value: "dark", label: "Dark", icon: Moon, preview: "bg-[oklch(0.16_0.004_260)]" },
  { value: "light", label: "Light", icon: Sun, preview: "bg-[oklch(0.982_0.002_260)]" },
  {
    value: "system",
    label: "System",
    icon: Monitor,
    preview: "bg-[linear-gradient(135deg,oklch(0.982_0.002_260)_50%,oklch(0.16_0.004_260)_50%)]",
  },
]

/** Three miniature app previews; the chosen one gets an iridescent ring. */
export function ThemePicker() {
  const { theme, setTheme } = useTheme()
  return (
    <fieldset className="m-0 grid grid-cols-3 gap-3 border-0 p-0">
      <legend className="sr-only">Theme</legend>
      {THEMES.map((t) => {
        const active = theme === t.value
        return (
          <label
            key={t.value}
            className={cn(
              "relative grid cursor-pointer gap-2 rounded-lg border p-1.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
              active ? "border-link ring-1 ring-link" : "border-border hover:border-input",
            )}
          >
            <input
              type="radio"
              name="theme"
              value={t.value}
              checked={active}
              onChange={() => setTheme(t.value)}
              className="sr-only"
            />
            <span className={cn("relative block h-20 overflow-hidden rounded-md border border-border", t.preview)}>
              <span className="absolute inset-y-0 left-0 w-8 border-r border-gray-500/20 bg-gray-500/10" />
              <span className="absolute top-3 left-11 h-2 w-1/4 rounded-sm bg-gray-500/40" />
              <span className="absolute top-7 right-3 left-11 h-8 rounded border border-gray-500/20" />
            </span>
            <span className="flex items-center gap-2 px-1 pb-0.5 text-[0.8125rem] font-medium">
              <t.icon className="size-4 text-muted-foreground" aria-hidden />
              {t.label}
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}
