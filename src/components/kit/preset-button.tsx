import type { ComponentProps } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * A shortcut that sets a value to a preset. When the current value matches,
 * it shows a quiet selected state (not the solid primary fill, which is for
 * actions), so values passing through presets don't flash.
 */
export function PresetButton({
  selected,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "variant"> & { selected: boolean }) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={selected}
      className={cn(selected && "border-link bg-accent text-foreground hover:bg-accent", className)}
      {...props}
    />
  )
}
