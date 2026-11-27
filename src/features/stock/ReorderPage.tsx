import { Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useReorder } from '@/api/hooks'
import type { ReorderRow } from '@/api/types'
import { DataTable, type Col } from '@/components/DataTable'
import { Field } from '@/components/Field'
import { PageHeader } from '@/components/PageHeader'
import { SelectField } from '@/components/SelectField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { formatKip, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

export default function ReorderPage() {
  const { t } = useTranslation()
  const [windowDays, setWindowDays] = useState(30)
  const [lead, setLead] = useState(7)
  const [cover, setCover] = useState(14)
  const [onlyNeeded, setOnlyNeeded] = useState(true)
  const { data, isLoading } = useReorder({ window: windowDays, lead, cover })
  const rows = useMemo(() => data?.filter((r) => !onlyNeeded || r.suggested_qty > 0), [data, onlyNeeded])
  const budget = (rows ?? []).reduce((a, r) => a + r.suggested_qty * (r.last_cost ?? 0), 0)

  const columns = useMemo<Col<ReorderRow>[]>(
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
        enableGlobalFilter: false,
        cell: ({ row }) => (
          <span className={cn(row.original.on_hand < row.original.min_stock && 'text-warning')}>
            {formatNumber(row.original.on_hand)}
            <span className="ml-1 text-xs text-muted-foreground">/ {formatNumber(row.original.min_stock)}</span>
          </span>
        ),
      },
      { accessorKey: 'daily_usage', header: t('stock.dailyUsage'), meta: { align: 'right' }, enableGlobalFilter: false, cell: ({ getValue }) => formatNumber(getValue<number>()) },
      {
        accessorKey: 'days_of_cover',
        header: t('stock.daysOfCover'),
        meta: { align: 'right' },
        enableGlobalFilter: false,
        sortUndefined: 'last',
        cell: ({ getValue }) => {
          const d = getValue<number | null>()
          if (d === null) return <span className="text-muted-foreground">{t('stock.noStockForever')}</span>
          return <span className={cn(d <= lead ? 'text-negative' : d <= lead + cover ? 'text-warning' : 'text-text-secondary')}>{d} {t('common.days')}</span>
        },
      },
      {
        accessorKey: 'suggested_qty',
        header: t('stock.suggested'),
        meta: { align: 'right' },
        enableGlobalFilter: false,
        cell: ({ row }) => (
          <span className="font-mono font-medium">
            {row.original.suggested_qty > 0 ? formatNumber(row.original.suggested_qty) : '—'}
            <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">{row.original.unit_name}</span>
          </span>
        ),
      },
      { accessorKey: 'last_cost', header: t('stock.lastCost'), meta: { align: 'right' }, enableGlobalFilter: false, cell: ({ getValue }) => (getValue<number | null>() === null ? '—' : formatKip(getValue<number>())) },
      { accessorKey: 'last_supplier', header: t('stock.lastSupplier'), cell: ({ getValue }) => <span className="text-text-secondary">{getValue<string | null>() ?? '—'}</span> },
    ],
    [t, lead, cover],
  )

  async function exportExcel() {
    const { utils, writeFile } = await import('xlsx')
    const sheet = utils.json_to_sheet(
      (rows ?? []).map((r) => ({
        drug: `${r.name} ${r.strength}`,
        unit: r.unit_name,
        on_hand: r.on_hand,
        min_stock: r.min_stock,
        daily_usage: r.daily_usage,
        days_of_cover: r.days_of_cover ?? '',
        suggested_qty: r.suggested_qty,
        last_cost: r.last_cost ?? '',
        estimated_cost: r.suggested_qty * (r.last_cost ?? 0),
        last_supplier: r.last_supplier ?? '',
      })),
    )
    const wb = utils.book_new()
    utils.book_append_sheet(wb, sheet, 'reorder')
    writeFile(wb, `reorder-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  return (
    <>
      <PageHeader
        title={t('stock.reorderTitle')}
        description={t('stock.reorderHint')}
        actions={
          <Button variant="outline" onClick={exportExcel} disabled={!rows?.length}>
            <Download strokeWidth={1.5} /> {t('stock.exportExcel')}
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <Field label={t('stock.window')} htmlFor="r-win" className="w-44">
          <SelectField
            id="r-win"
            value={windowDays}
            onChange={(v) => setWindowDays(Number(v))}
            options={[30, 60, 90].map((d) => ({ value: String(d), label: t('stock.windowDays', { count: d }) }))}
          />
        </Field>
        <Field label={t('stock.leadDays')} htmlFor="r-lead" className="w-32">
          <Input id="r-lead" type="number" min={0} value={lead} onChange={(e) => setLead(Math.max(0, Number(e.target.value) || 0))} className="tabular" />
        </Field>
        <Field label={t('stock.coverDays')} htmlFor="r-cover" className="w-32">
          <Input id="r-cover" type="number" min={0} value={cover} onChange={(e) => setCover(Math.max(0, Number(e.target.value) || 0))} className="tabular" />
        </Field>
        <div className="ml-auto text-right">
          <div className="text-xs text-muted-foreground">{t('stock.estCost')}</div>
          <div className="text-xl font-medium tabular">{formatKip(budget)}</div>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={rows}
        loading={isLoading}
        toolbar={
          <label className="flex items-center gap-2 text-sm text-text-secondary">
            <Switch checked={onlyNeeded} onCheckedChange={setOnlyNeeded} />
            {t('stock.onlyNeeded')}
          </label>
        }
      />
    </>
  )
}
