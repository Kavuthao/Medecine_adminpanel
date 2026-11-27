import { Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function RowActions({ label, onEdit, onDelete }: { label: string; onEdit?: () => void; onDelete?: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex justify-end gap-1">
      {onEdit && (
        <Button variant="ghost" size="icon-sm" aria-label={`${t('common.edit')} ${label}`} onClick={onEdit}>
          <Pencil className="size-4" strokeWidth={1.5} />
        </Button>
      )}
      {onDelete && (
        <Button variant="ghost" size="icon-sm" aria-label={`${t('common.delete')} ${label}`} onClick={onDelete}>
          <Trash2 className="size-4 text-muted-foreground" strokeWidth={1.5} />
        </Button>
      )}
    </div>
  )
}
