import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMovements } from '@/api/hooks'
import type { MovementRow } from '@/api/types'
import { DataTable, type Col } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { SelectField } from '@/components/SelectField'
import { formatDateTime, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { MovementType } from '@/schemas'

const TYPES: MovementType[] = ['in', 'out', 'adjust', 'expired', 'damaged']

export default function MovementsPage() {
  const { t } = useTranslation()
  const [type, setType] = useState<string>('all')
  const { data, isLoading } = useMovements(type === 'all' ? undefined : { type })

  const columns = useMemo<Col<MovementRow>[]>(
    () => [
      { accessorKey: 'created_at', header: t('activity.time'), enableGlobalFilter: false, cell: ({ getValue }) => <span className="text-text-secondary tabular">{formatDateTime(getValue<string>())}</span> },
      { accessorKey: 'type', header: t('stock.adjustType'), cell: ({ getValue }) => t(`stock.movementType.${getValue<MovementType>()}`) },
      { accessorKey: 'drug_name', header: t('rx.drug'), cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span> },
      { accessorKey: 'lot_no', header: t('stock.lotNo'), cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<string>()}</span> },
      {
        accessorKey: 'qty',
        header: t('common.qty'),
        meta: { align: 'right' },
        enableGlobalFilter: false,
        cell: ({ getValue }) => {
          const q = getValue<number>()
          return <span className={cn('font-mono', q > 0 ? 'text-positive' : 'text-foreground')}>{q > 0 ? `+${formatNumber(q)}` : `−${formatNumber(-q)}`}</span>
        },
      },
      { accessorKey: 'reason', header: t('stock.reason'), cell: ({ getValue }) => <span className="text-text-secondary">{getValue<string>()}</span> },
      { accessorKey: 'user_name', header: t('stock.by'), cell: ({ getValue }) => <span className="text-text-secondary">{getValue<string>()}</span> },
    ],
    [t],
  )

  return (
    <>
      <PageHeader title={t('stock.movementsTitle')} />
      <DataTable
        columns={columns}
        data={data}
        loading={isLoading}
        dense
        toolbar={
          <div className="w-44">
            <SelectField
              value={type}
              onChange={setType}
              options={[{ value: 'all', label: t('common.all') }, ...TYPES.map((x) => ({ value: x, label: t(`stock.movementType.${x}`) }))]}
            />
          </div>
        }
      />
    </>
  )
}
