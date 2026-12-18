/**
 * Icons for categories and goals, stored as stable keys. The UI maps each key
 * to a line icon (components/kit/item-icon.tsx), so the domain stays free of React.
 */
export const ICONS = [
  "tag",
  "briefcase",
  "wrench",
  "coins",
  "home",
  "cart",
  "bulb",
  "train",
  "car",
  "fuel",
  "shield",
  "phone",
  "wifi",
  "health",
  "utensils",
  "coffee",
  "film",
  "music",
  "gamepad",
  "bag",
  "tv",
  "plane",
  "palm",
  "mountain",
  "map",
  "scissors",
  "dumbbell",
  "book",
  "graduation",
  "laptop",
  "paw",
  "baby",
  "gift",
  "gem",
  "package",
  "lifebuoy",
  "chart",
  "piggy",
  "card",
  "target",
] as const

export type IconKey = (typeof ICONS)[number]

export const DEFAULT_CATEGORY_ICON: IconKey = "tag"
export const DEFAULT_GOAL_ICON: IconKey = "target"

export function isIconKey(value: string): value is IconKey {
  return ICONS.some((key) => key === value)
}

/** Reads a stored icon, falling back when it's unknown (older rows stored emoji). */
export function toIconKey(value: string, fallback: IconKey): IconKey {
  return isIconKey(value) ? value : fallback
}
