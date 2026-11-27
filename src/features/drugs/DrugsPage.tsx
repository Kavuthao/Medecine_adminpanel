import { FileSpreadsheet, Pencil, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useDrugs } from '@/api/hooks'
import type { DrugRow } from '@/api/types'
import { DataTable, type Col } from '@/components/DataTable'
import { StatusDot } from '@/components/LotChip'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { formatKip, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { DrugFormDialog } from './DrugFormDialog'

export default function DrugsPage() {
  const { t } = useTranslation()
  const canManage = useAuth((s) => s.can('drugs.manage'))
  const [showInactive, setShowInactive] = useState(false)
  const { data, isLoading } = useDrugs()
  const [editing, setEditing] = useState<DrugRow | null>(null)
  const [open, setOpen] = useState(false)

  const rows = useMemo(() => data?.filter((d) => showInactive || d.is_active), [data, showInactive])

  const columns = useMemo<Col<DrugRow>[]>(
    () => [
      {
        accessorKey: 'name',
        header: t('drug.name'),
        cell: ({ row }) => (
          <div className={cn('min-w-0', !row.original.is_active && 'opacity-50')}>
            <div className="font-medium">
              {row.original.name} <span className="font-normal text-text-secondary">{row.original.strength}</span>
            </div>
            <div className="text-xs text-muted-foreground">{row.original.generic_name}</div>
          </div>
        ),
      },
      {
        accessorKey: 'barcode',
        header: t('drug.barcode'),
        cell: ({ getValue }) => <span className="font-mono text-xs text-text-secondary">{getValue<string>()}</span>,
      },
      { accessorKey: 'category_name', header: t('drug.category'), cell: ({ getValue }) => <span className="text-text-secondary">{getValue<string>()}</span> },
      { accessorKey: 'unit_name', header: t('drug.unit'), enableGlobalFilter: false },
      {
        accessorKey: 'sell_price',
        header: t('drug.sellPrice'),
        meta: { align: 'right' },
        enableGlobalFilter: false,
        cell: ({ getValue }) => formatKip(getValue<number>()),
      },
      {
        accessorKey: 'on_hand',
        header: t('drug.onHand'),
        meta: { align: 'right' },
        enableGlobalFilter: false,
        cell: ({ row }) => {
          const low = row.original.on_hand < row.original.min_stock
          return (
            <span className="inline-flex items-center justify-end gap-1.5">
              {low && <StatusDot tone="warning" />}
              <span className={cn(low && 'text-warning')}>{formatNumber(row.original.on_hand)}</span>
              <span className="text-xs text-muted-foreground">/ {formatNumber(row.original.min_stock)}</span>
            </span>
          )
        },
      },
      ...(canManage
        ? [
            {
              id: 'actions',
              header: '',
              meta: { align: 'right' as const, className: 'w-12' },
              cell: ({ row }: { row: { original: DrugRow } }) => (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`${t('common.edit')} ${row.original.name}`}
                  onClick={() => {
                    setEditing(row.original)
                    setOpen(true)
                  }}
                >
                  <Pencil className="size-4" strokeWidth={1.5} />
                </Button>
              ),
            } satisfies Col<DrugRow>,
          ]
        : []),
    ],
    [t, canManage],
  )

  return (
    <>
      <PageHeader
        title={t('drug.title')}
        actions={
          canManage && (
            <>
              <Button asChild variant="outline">
                <Link to="/drugs/import">
                  <FileSpreadsheet strokeWidth={1.5} /> {t('nav.import')}
                </Link>
              </Button>
              <Button
                onClick={() => {
                  setEditing(null)
                  setOpen(true)
                }}
              >
                <Plus strokeWidth={1.5} /> {t('drug.add')}
              </Button>
            </>
          )
        }
      />
      <DataTable
        columns={columns}
        data={rows}
        loading={isLoading}
        searchPlaceholder={t('rx.searchDrug')}
        toolbar={
          <label className="flex items-center gap-2 text-sm text-text-secondary">
            <Switch checked={showInactive} onCheckedChange={setShowInactive} />
            {t('drug.showInactive')}
          </label>
        }
      />
      {canManage && <DrugFormDialog open={open} onOpenChange={setOpen} drug={editing} />}
    </>
  )
}
