import { ArchiveRestore } from "lucide-react"
import { toast } from "sonner"
import { ItemIcon } from "@/components/kit/item-icon"
import { Button } from "@/components/ui/button"
import type { Category } from "@/domain/types"
import { useBudget } from "@/store/budget-store"

export function RestoreChip({ category }: { category: Category }) {
  const save = useBudget((s) => s.saveCategory)
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        save({ ...category, archived: undefined })
        toast.success(`${category.name} restored`)
      }}
    >
      <ItemIcon icon={category.icon} className="text-muted-foreground" />
      {category.name}
      <ArchiveRestore className="text-muted-foreground" />
    </Button>
  )
}
