import { Command } from "cmdk"
import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function PaletteItem({
  value,
  icon: Icon,
  tone,
  label,
  hint,
  trailing,
  onSelect,
}: {
  value: string
  icon: LucideIcon
  tone?: string
  label: string
  hint?: string
  trailing?: ReactNode
  onSelect: () => void
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm outline-none select-none data-[selected=true]:bg-muted",
        tone && `tone-${tone}`,
      )}
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        <span className="font-medium">{label}</span>
        {hint && <span className="ml-2 text-xs text-faint">{hint}</span>}
      </span>
      {trailing}
    </Command.Item>
  )
}
