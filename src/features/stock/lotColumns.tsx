import type { TFunction } from 'i18next'
import type { LotRow } from '@/api/types'
import type { Col } from '@/components/DataTable'
import { LotChip } from '@/components/LotChip'
import { formatKip, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

export function lotColumns(t: TFunction, extra: Col<LotRow>[] = []): Col<LotRow>[] {
  return [
    {
      accessorKey: 'drug_name',
      header: t('rx.drug'),
      cell: ({ row }) => (
        <span>
          <span className="font-medium">{row.original.drug_name}</span>{' '}
          <span className="text-text-secondary">{row.original.strength}</span>
        </span>
      ),
    },
    {
      accessorKey: 'lot_no',
      header: t('stock.lotNo'),
      cell: ({ row }) => <LotChip lotNo={row.original.lot_no} expiry={row.original.expiry_date} status={row.original.status} />,
    },
    {
      accessorKey: 'days_left',
      header: t('stock.expiry'),
      enableGlobalFilter: false,
      cell: ({ row }) => {
        const d = row.original.days_left
        return (
          <span className={cn('text-sm tabular', row.original.status === 'expired' ? 'text-negative' : row.original.status === 'near' ? 'text-warning' : 'text-text-secondary')}>
            {d < 0 ? t('stock.expiredAgo', { count: -d }) : t('stock.daysLeft', { count: d })}
          </span>
        )
      },
    },
    { accessorKey: 'supplier_name', header: t('stock.supplier'), cell: ({ getValue }) => <span className="text-text-secondary">{getValue<string>()}</span> },
    {
      accessorKey: 'cost_price',
      header: t('stock.costPrice'),
      meta: { align: 'right' },
      enableGlobalFilter: false,
      cell: ({ getValue }) => formatKip(getValue<number>()),
    },
    {
      accessorKey: 'qty_remaining',
      header: t('stock.remaining'),
      meta: { align: 'right' },
      enableGlobalFilter: false,
      cell: ({ row }) => (
        <span>
          {formatNumber(row.original.qty_remaining)}
          <span className="ml-1 text-xs text-muted-foreground">/ {formatNumber(row.original.qty_received)}</span>
        </span>
      ),
    },
    ...extra,
  ]
}
