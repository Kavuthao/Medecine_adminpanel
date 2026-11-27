import { SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLots } from '@/api/hooks'
import type { LotRow } from '@/api/types'
import { DataTable, type Col } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/stores/auth'
import { AdjustDialog } from './AdjustDialog'
import { lotColumns } from './lotColumns'

export default function LotsPage() {
  const { t } = useTranslation()
  const canAdjust = useAuth((s) => s.can('stock.adjust'))
  const [inStock, setInStock] = useState(true)
  const { data, isLoading } = useLots(inStock ? { in_stock: 1 } : undefined)
  const [adjusting, setAdjusting] = useState<LotRow | null>(null)

  const columns = useMemo(
    () =>
      lotColumns(
        t,
        canAdjust
          ? [
              {
                id: 'actions',
                header: '',
                meta: { align: 'right', className: 'w-24' },
                cell: ({ row }) => (
                  <Button variant="ghost" size="sm" onClick={() => setAdjusting(row.original)}>
                    <SlidersHorizontal className="size-4" strokeWidth={1.5} /> {t('stock.adjust')}
                  </Button>
                ),
              } satisfies Col<LotRow>,
            ]
          : [],
      ),
    [t, canAdjust],
  )

  return (
    <>
      <PageHeader title={t('stock.lotsTitle')} />
      <DataTable
        columns={columns}
        data={data}
        loading={isLoading}
        searchPlaceholder={`${t('rx.drug')}, ${t('stock.lotNo')}`}
        toolbar={
          <label className="flex items-center gap-2 text-sm text-text-secondary">
            <Switch checked={inStock} onCheckedChange={setInStock} />
            {t('stock.inStockOnly')}
          </label>
        }
      />
      <AdjustDialog lot={adjusting} onOpenChange={(o) => !o && setAdjusting(null)} />
    </>
  )
}
