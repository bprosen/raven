import {
  Baby,
  BookOpen,
  BriefcaseBusiness,
  Car,
  ChartLine,
  Clapperboard,
  Coffee,
  Coins,
  CreditCard,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gem,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  LifeBuoy,
  Lightbulb,
  type LucideIcon,
  Map as MapIcon,
  Mountain,
  Music,
  Package,
  PawPrint,
  PiggyBank,
  Plane,
  Scissors,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Tag,
  Target,
  TramFront,
  TreePalm,
  Tv,
  Utensils,
  Wifi,
  Wrench,
} from "lucide-react"
import { ICONS, type IconKey } from "@/domain/icons"
import { cssVars } from "@/lib/css"
import { cn } from "@/lib/utils"

const ICON: Record<IconKey, LucideIcon> = {
  tag: Tag,
  briefcase: BriefcaseBusiness,
  wrench: Wrench,
  coins: Coins,
  home: House,
  cart: ShoppingCart,
  bulb: Lightbulb,
  train: TramFront,
  car: Car,
  fuel: Fuel,
  shield: Shield,
  phone: Smartphone,
  wifi: Wifi,
  health: HeartPulse,
  utensils: Utensils,
  coffee: Coffee,
  film: Clapperboard,
  music: Music,
  gamepad: Gamepad2,
  bag: ShoppingBag,
  tv: Tv,
  plane: Plane,
  palm: TreePalm,
  mountain: Mountain,
  map: MapIcon,
  scissors: Scissors,
  dumbbell: Dumbbell,
  book: BookOpen,
  graduation: GraduationCap,
  laptop: Laptop,
  paw: PawPrint,
  baby: Baby,
  gift: Gift,
  gem: Gem,
  package: Package,
  lifebuoy: LifeBuoy,
  chart: ChartLine,
  piggy: PiggyBank,
  card: CreditCard,
  target: Target,
}

/** Words for each icon, used as the picker's accessible names. */
const ICON_LABEL: Record<IconKey, string> = {
  tag: "Tag",
  briefcase: "Briefcase",
  wrench: "Wrench",
  coins: "Coins",
  home: "Home",
  cart: "Shopping cart",
  bulb: "Light bulb",
  train: "Train",
  car: "Car",
  fuel: "Fuel",
  shield: "Shield",
  phone: "Phone",
  wifi: "Wi-Fi",
  health: "Health",
  utensils: "Utensils",
  coffee: "Coffee",
  film: "Film",
  music: "Music",
  gamepad: "Games",
  bag: "Shopping bag",
  tv: "TV",
  plane: "Plane",
  palm: "Palm tree",
  mountain: "Mountain",
  map: "Map",
  scissors: "Scissors",
  dumbbell: "Dumbbell",
  book: "Book",
  graduation: "Graduation cap",
  laptop: "Laptop",
  paw: "Pet",
  baby: "Baby",
  gift: "Gift",
  gem: "Gem",
  package: "Package",
  lifebuoy: "Lifebuoy",
  chart: "Chart",
  piggy: "Piggy bank",
  card: "Credit card",
  target: "Bullseye",
}

/** A category or goal icon. Decorative: the name beside it carries the meaning. */
export function ItemIcon({ icon, className }: { icon: IconKey; className?: string }) {
  const Icon = ICON[icon]
  return <Icon aria-hidden strokeWidth={1.75} className={cn("size-4 shrink-0", className)} />
}

/**
 * The same icon in a small rounded tile, for lists. `color` tints it with a
 * data color (a budget group or goal tone); without one it stays neutral.
 */
export function IconTile({ icon, color, className }: { icon: IconKey; color?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-lg",
        color ? "bg-[color-mix(in_oklab,var(--tile)_14%,transparent)] text-(--tile)" : "bg-muted text-muted-foreground",
        className,
      )}
      style={color ? cssVars({ "--tile": color }) : undefined}
    >
      <ItemIcon icon={icon} />
    </span>
  )
}

export function IconPicker({ value, onChange }: { value: IconKey; onChange: (icon: IconKey) => void }) {
  return (
    <div className="grid grid-cols-10 gap-1">
      {ICONS.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          aria-label={ICON_LABEL[key]}
          title={ICON_LABEL[key]}
          onClick={() => onChange(key)}
          className={cn(
            "grid aspect-square place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            value === key && "bg-accent text-foreground ring-1 ring-primary",
          )}
        >
          <ItemIcon icon={key} />
        </button>
      ))}
    </div>
  )
}
