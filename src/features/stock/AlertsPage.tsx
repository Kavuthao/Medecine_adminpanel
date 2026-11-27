import { CircleCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAlerts, useSettings } from '@/api/hooks'
import type { LotRow, LowStockRow } from '@/api/types'
import { DataTable, type Col } from '@/components/DataTable'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { formatKip, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { AdjustDialog } from './AdjustDialog'
import { lotColumns } from './lotColumns'

type Tab = 'near' | 'expired' | 'low'

export default function AlertsPage() {
  const { t } = useTranslation()
  const { data, isLoading } = useAlerts()
  const { data: settings } = useSettings()
  const canAdjust = useAuth((s) => s.can('stock.adjust'))
  const [tab, setTab] = useState<Tab>('near')
  const [writeOff, setWriteOff] = useState<LotRow | null>(null)

  const lotCols = useMemo(
    () =>
      lotColumns(t, [
        {
          id: 'value',
          header: t('reports.stockValue'),
          meta: { align: 'right' },
          enableGlobalFilter: false,
          accessorFn: (l) => l.qty_remaining * l.cost_price,
          cell: ({ getValue }) => formatKip(getValue<number>()),
        },
        ...(canAdjust
          ? [
              {
                id: 'actions',
                header: '',
                meta: { align: 'right' as const, className: 'w-32' },
                cell: ({ row }: { row: { original: LotRow } }) =>
                  row.original.status === 'expired' ? (
                    <Button variant="outline" size="sm" onClick={() => setWriteOff(row.original)}>
                      {t('stock.writeOff')}
                    </Button>
                  ) : null,
              } satisfies Col<LotRow>,
            ]
          : []),
      ]),
    [t, canAdjust],
  )

  const lowCols = useMemo<Col<LowStockRow>[]>(
    () => [
      {
        accessorKey: 'name',
        header: t('rx.drug'),
        cell: ({ row }) => (
          <span>
            <span className="font-medium">{row.original.name}</span> <span className="text-text-secondary">{row.original.strength}</span>
          </span>
        ),
      },
      {
        accessorKey: 'on_hand',
        header: t('stock.onHand'),
        meta: { align: 'right' },
        cell: ({ row }) => (
          <span className="text-warning">
            {formatNumber(row.original.on_hand)} <span className="text-xs text-muted-foreground">{row.original.unit_name}</span>
          </span>
        ),
      },
      { accessorKey: 'min_stock', header: t('stock.minStock'), meta: { align: 'right' }, cell: ({ getValue }) => formatNumber(getValue<number>()) },
      {
        id: 'bar',
        header: '',
        meta: { className: 'w-40' },
        cell: ({ row }) => (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary" aria-hidden>
            <div className="h-full rounded-full bg-warning" style={{ width: `${Math.min(100, (row.original.on_hand / Math.max(1, row.original.min_stock)) * 100)}%` }} />
          </div>
        ),
      },
    ],
    [t],
  )

  const counts = { near: data?.near.length ?? 0, expired: data?.expired.length ?? 0, low: data?.low.length ?? 0 }
  const tabs: { id: Tab; label: string }[] = [
    { id: 'near', label: t('stock.nearTab') },
    { id: 'expired', label: t('stock.expiredTab') },
    { id: 'low', label: t('stock.lowTab') },
  ]

  return (
    <>
      <PageHeader
        title={t('stock.alertsTitle')}
        description={t('stock.nearHint', { days: settings?.expiry_alert_days ?? 90 })}
        actions={
          <Button asChild variant="outline">
            <Link to="/stock/reorder">{t('nav.reorder')}</Link>
          </Button>
        }
      />
      <div role="tablist" className="mb-4 flex gap-1 border-b">
        {tabs.map((x) => (
          <button
            key={x.id}
            role="tab"
            type="button"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={cn(
              '-mb-px flex h-10 items-center gap-2 border-b-2 border-transparent px-3 text-sm text-text-secondary transition-colors hover:text-foreground',
              tab === x.id && 'border-foreground text-foreground',
            )}
          >
            {x.label}
            <span
              className={cn(
                'font-mono text-xs tabular',
                counts[x.id] > 0 ? (x.id === 'expired' ? 'text-negative' : 'text-warning') : 'text-muted-foreground',
              )}
            >
              {counts[x.id]}
            </span>
          </button>
        ))}
      </div>
      {!isLoading && counts[tab] === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState icon={CircleCheck} title={t('common.empty')} />
        </div>
      ) : tab === 'low' ? (
        <DataTable columns={lowCols} data={data?.low} loading={isLoading} />
      ) : (
        <DataTable columns={lotCols} data={tab === 'near' ? data?.near : data?.expired} loading={isLoading} />
      )}
      <AdjustDialog lot={writeOff} defaultType="expired" onOpenChange={(o) => !o && setWriteOff(null)} />
    </>
  )
}
