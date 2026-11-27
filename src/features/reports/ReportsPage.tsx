import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useDeadStock, useDrugs, useLoss, useProfit, usePurchaseCosts, useTopSellers } from '@/api/hooks'
import type { DeadStockRow, MovementRow } from '@/api/types'
import { Combobox } from '@/components/Combobox'
import { DataTable, type Col } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { SelectField } from '@/components/SelectField'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatDateTime, formatKip, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { axisProps, gridProps, kipShort, monthLabel, TooltipCard } from './chartParts'
import { ProfitChart } from './ProfitChart'

type Tab = 'profit' | 'sellers' | 'loss' | 'purchases'
const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)']

function fromMonths(n: number) {
  return dayjs().subtract(n - 1, 'month').startOf('month').format('YYYY-MM-DD')
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-text-secondary">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: i.color }} aria-hidden />
          {i.label}
        </span>
      ))}
    </div>
  )
}

function ProfitTab({ months }: { months: number }) {
  const { t } = useTranslation()
  const { data = [], isLoading } = useProfit({ from: fromMonths(months) })
  const totals = data.reduce((a, r) => ({ revenue: a.revenue + r.revenue, cost: a.cost + r.cost, profit: a.profit + r.profit }), { revenue: 0, cost: 0, profit: 0 })
  const margin = totals.revenue ? Math.round((totals.profit / totals.revenue) * 100) : 0
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-4">
        {[
          [t('reports.profitLabel'), formatKip(totals.profit)],
          [t('reports.revenue'), formatKip(totals.revenue)],
          [t('reports.cost'), formatKip(totals.cost)],
          [t('reports.margin'), `${margin}%`],
        ].map(([label, value], i) => (
          <div key={label} className="rounded-xl border bg-card px-5 py-4">
            <div className="text-sm text-text-secondary">{label}</div>
            <div className={cn('mt-3 text-[26px] leading-none font-medium tabular', i > 0 && 'text-text-secondary')}>{value}</div>
          </div>
        ))}
      </div>
      <Panel title={t('reports.profit')} description={t('reports.profitHint')}>
        {isLoading ? <Skeleton className="h-[340px]" /> : <ProfitChart data={data} height={340} />}
      </Panel>
      <Panel bodyClassName="p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="h-10 px-5 text-left font-normal">{t('common.date')}</th>
              <th className="px-5 text-right font-normal">{t('reports.revenue')}</th>
              <th className="px-5 text-right font-normal">{t('reports.cost')}</th>
              <th className="px-5 text-right font-normal">{t('reports.profitLabel')}</th>
              <th className="px-5 text-right font-normal">{t('reports.margin')}</th>
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((r) => (
              <tr key={r.month} className="border-b last:border-0">
                <td className="h-11 px-5">{monthLabel(r.month)}</td>
                <td className="px-5 text-right text-text-secondary tabular">{formatKip(r.revenue)}</td>
                <td className="px-5 text-right text-text-secondary tabular">{formatKip(r.cost)}</td>
                <td className="px-5 text-right font-medium tabular">{formatKip(r.profit)}</td>
                <td className="px-5 text-right tabular">{r.revenue ? Math.round((r.profit / r.revenue) * 100) : 0}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  )
}

function SellersTab() {
  const { t } = useTranslation()
  const [days, setDays] = useState(90)
  const [deadDays, setDeadDays] = useState(60)
  const { data: top = [], isLoading } = useTopSellers({ days, limit: 10 })
  const { data: dead, isLoading: deadLoading } = useDeadStock({ days: deadDays })
  const max = Math.max(1, ...top.map((r) => r.qty))

  const deadCols = useMemo<Col<DeadStockRow>[]>(
    () => [
      {
        accessorKey: 'drug_name',
        header: t('rx.drug'),
        cell: ({ row }) => (
          <span>
            <span className="font-medium">{row.original.drug_name}</span> <span className="text-text-secondary">{row.original.strength}</span>
          </span>
        ),
      },
      { accessorKey: 'on_hand', header: t('stock.onHand'), meta: { align: 'right' }, cell: ({ getValue }) => formatNumber(getValue<number>()) },
      { accessorKey: 'value', header: t('reports.stockValue'), meta: { align: 'right' }, cell: ({ getValue }) => formatKip(getValue<number>()) },
      {
        accessorKey: 'last_out',
        header: t('reports.lastOut'),
        meta: { align: 'right' },
        cell: ({ getValue }) => {
          const v = getValue<string | null>()
          return <span className="text-text-secondary">{v ? formatDate(v) : t('reports.never')}</span>
        },
      },
    ],
    [t],
  )

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <Panel
        title={t('reports.topSellers')}
        description={t('reports.topHint', { days })}
        actions={
          <div className="w-36">
            <SelectField value={days} onChange={(v) => setDays(Number(v))} options={[30, 90, 180].map((d) => ({ value: String(d), label: t('stock.windowDays', { count: d }) }))} />
          </div>
        }
        bodyClassName="px-0 pb-2"
      >
        {isLoading ? (
          <Skeleton className="mx-5 h-72" />
        ) : (
          <ol>
            {top.map((r, i) => (
              <li key={r.drug_id} className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-x-3 border-t px-5 py-2.5">
                <span className="font-mono text-xs text-muted-foreground tabular">{i + 1}</span>
                <div className="min-w-0">
                  <div className="truncate text-sm">
                    <span className="font-medium">{r.drug_name}</span> <span className="text-text-secondary">{r.strength}</span>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
                    <div className={cn('h-full rounded-full', i === 0 ? 'bg-primary' : 'bg-foreground/25')} style={{ width: `${(r.qty / max) * 100}%` }} />
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm tabular">{formatNumber(r.qty)}</div>
                  <div className="text-xs text-muted-foreground tabular">{formatKip(r.revenue)}</div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
      <div className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-medium">{t('reports.deadStock')}</h2>
            <p className="text-sm text-muted-foreground">{t('reports.deadHint', { days: deadDays })}</p>
          </div>
          <div className="w-36">
            <SelectField value={deadDays} onChange={(v) => setDeadDays(Number(v))} options={[30, 60, 90].map((d) => ({ value: String(d), label: `${d} ${t('common.days')}` }))} />
          </div>
        </div>
        <DataTable columns={deadCols} data={dead} loading={deadLoading} searchable={false} pageSize={12} />
      </div>
    </div>
  )
}

function LossTab({ months }: { months: number }) {
  const { t } = useTranslation()
  const { data, isLoading } = useLoss({ from: fromMonths(months) })
  const total = (data?.months ?? []).reduce((a, r) => a + r.expired + r.damaged, 0)
  const cols = useMemo<Col<MovementRow & { value: number }>[]>(
    () => [
      { accessorKey: 'created_at', header: t('common.date'), cell: ({ getValue }) => <span className="text-text-secondary tabular">{formatDateTime(getValue<string>())}</span> },
      { accessorKey: 'type', header: t('stock.adjustType'), cell: ({ getValue }) => t(`stock.movementType.${getValue<'expired' | 'damaged'>()}`) },
      { accessorKey: 'drug_name', header: t('rx.drug'), cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span> },
      { accessorKey: 'lot_no', header: t('stock.lotNo'), cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<string>()}</span> },
      { accessorKey: 'qty', header: t('common.qty'), meta: { align: 'right' }, cell: ({ getValue }) => formatNumber(Math.abs(getValue<number>())) },
      { accessorKey: 'value', header: t('reports.stockValue'), meta: { align: 'right' }, cell: ({ getValue }) => formatKip(getValue<number>()) },
      { accessorKey: 'reason', header: t('stock.reason'), cell: ({ getValue }) => <span className="text-text-secondary">{getValue<string>()}</span> },
    ],
    [t],
  )
  const legend = [
    { label: t('reports.expired'), color: SERIES[1] },
    { label: t('reports.damaged'), color: SERIES[0] },
  ]
  return (
    <div className="flex flex-col gap-6">
      <Panel
        title={t('reports.loss')}
        description={t('reports.lossHint')}
        actions={
          <div className="text-right">
            <div className="text-xs text-muted-foreground">{t('reports.lossTotal')}</div>
            <div className="text-xl font-medium tabular">{formatKip(total)}</div>
          </div>
        }
      >
        <div className="mb-3">
          <Legend items={legend} />
        </div>
        {isLoading ? (
          <Skeleton className="h-[280px]" />
        ) : (
          <div style={{ height: 280 }} role="img" aria-label={t('reports.loss')}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.months} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="32%">
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="month" tickFormatter={monthLabel} {...axisProps} dy={6} />
                <YAxis tickFormatter={kipShort} width={44} {...axisProps} />
                <Tooltip
                  cursor={{ fill: 'var(--secondary)', opacity: 0.7 }}
                  content={({ active, payload }) => {
                    const r = payload?.[0]?.payload as { month: string; expired: number; damaged: number } | undefined
                    if (!active || !r) return null
                    return (
                      <TooltipCard
                        title={monthLabel(r.month)}
                        rows={[
                          { label: t('reports.expired'), value: formatKip(r.expired), color: SERIES[1] },
                          { label: t('reports.damaged'), value: formatKip(r.damaged), color: SERIES[0] },
                          { label: t('common.total'), value: formatKip(r.expired + r.damaged), strong: true },
                        ]}
                      />
                    )
                  }}
                />
                <Bar dataKey="damaged" stackId="l" fill={SERIES[0]} stroke="var(--card)" strokeWidth={2} maxBarSize={48} />
                <Bar dataKey="expired" stackId="l" fill={SERIES[1]} stroke="var(--card)" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>
      <DataTable columns={cols} data={data?.items} loading={isLoading} pageSize={10} />
    </div>
  )
}

function PurchasesTab() {
  const { t } = useTranslation()
  const { data: drugs = [] } = useDrugs()
  const [drugId, setDrugId] = useState<number | null>(null)
  const effective = drugId ?? drugs[0]?.id ?? null
  const { data, isLoading } = usePurchaseCosts(effective)

  const suppliers = data?.suppliers ?? []
  const color = (supplierId: number) => SERIES[suppliers.findIndex((s) => s.supplier_id === supplierId) % SERIES.length]
  const chartData = useMemo(() => {
    const byDate = new Map<string, Record<string, number | string>>()
    for (const p of data?.points ?? []) {
      const row = byDate.get(p.date) ?? { date: p.date }
      row[`s${p.supplier_id}`] = p.cost_price
      byDate.set(p.date, row)
    }
    return [...byDate.values()]
  }, [data])

  return (
    <div className="flex flex-col gap-6">
      <Panel
        title={t('reports.purchases')}
        description={t('reports.purchasesHint')}
        actions={
          <div className="w-72">
            <Combobox
              label={t('reports.pickDrug')}
              value={effective}
              onChange={setDrugId}
              placeholder={t('reports.pickDrug')}
              searchPlaceholder={t('rx.searchDrug')}
              items={drugs.map((d) => ({ value: d.id, label: `${d.name} ${d.strength}`, keywords: [d.generic_name] }))}
            />
          </div>
        }
      >
        <div className="mb-3">
          <Legend items={suppliers.map((s) => ({ label: s.supplier_name, color: color(s.supplier_id) }))} />
        </div>
        {isLoading ? (
          <Skeleton className="h-[300px]" />
        ) : (
          <div style={{ height: 300 }} role="img" aria-label={t('reports.purchases')}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="date" tickFormatter={(d) => dayjs(d).format('DD MMM')} {...axisProps} dy={6} />
                <YAxis tickFormatter={(v) => formatNumber(v)} width={56} domain={['auto', 'auto']} {...axisProps} />
                <Tooltip
                  cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null
                    return (
                      <TooltipCard
                        title={formatDate(String(label))}
                        rows={payload.map((p) => {
                          const sid = Number(String(p.dataKey).slice(1))
                          return {
                            label: suppliers.find((s) => s.supplier_id === sid)?.supplier_name ?? '',
                            value: formatKip(Number(p.value)),
                            color: color(sid),
                          }
                        })}
                      />
                    )
                  }}
                />
                {suppliers.map((s) => (
                  <Line
                    key={s.supplier_id}
                    type="monotone"
                    dataKey={`s${s.supplier_id}`}
                    stroke={color(s.supplier_id)}
                    strokeWidth={2}
                    connectNulls
                    dot={{ r: 4, strokeWidth: 2, stroke: 'var(--card)', fill: color(s.supplier_id) }}
                    activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--card)' }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>
      <Panel bodyClassName="p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="h-10 px-5 text-left font-normal">{t('stock.supplier')}</th>
              <th className="px-5 text-right font-normal">{t('reports.lots')}</th>
              <th className="px-5 text-right font-normal">{t('reports.avgCost')}</th>
              <th className="px-5 text-right font-normal">{t('reports.lastCost')}</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.map((s) => (
              <tr key={s.supplier_id} className="border-b last:border-0">
                <td className="h-11 px-5">
                  <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-[3px]" style={{ background: color(s.supplier_id) }} aria-hidden />
                    {s.supplier_name}
                  </span>
                </td>
                <td className="px-5 text-right tabular">{s.count}</td>
                <td className="px-5 text-right tabular">{formatKip(s.avg_cost)}</td>
                <td className="px-5 text-right font-medium tabular">{formatKip(s.last_cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  )
}

export default function ReportsPage() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('profit')
  const [months, setMonths] = useState(6)
  const tabs: { id: Tab; label: string }[] = [
    { id: 'profit', label: t('reports.profit') },
    { id: 'sellers', label: t('reports.sellers') },
    { id: 'loss', label: t('reports.loss') },
    { id: 'purchases', label: t('reports.purchases') },
  ]
  return (
    <>
      <PageHeader
        title={t('reports.title')}
        actions={
          (tab === 'profit' || tab === 'loss') && (
            <div className="w-36">
              <SelectField value={months} onChange={(v) => setMonths(Number(v))} options={[3, 6, 12].map((m) => ({ value: String(m), label: t('reports.months', { count: m }) }))} />
            </div>
          )
        }
      />
      <div role="tablist" className="mb-6 flex gap-1 overflow-x-auto border-b">
        {tabs.map((x) => (
          <button
            key={x.id}
            role="tab"
            type="button"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={cn(
              '-mb-px h-10 shrink-0 border-b-2 border-transparent px-3 text-sm text-text-secondary transition-colors hover:text-foreground',
              tab === x.id && 'border-foreground text-foreground',
            )}
          >
            {x.label}
          </button>
        ))}
      </div>
      {tab === 'profit' && <ProfitTab months={months} />}
      {tab === 'sellers' && <SellersTab />}
      {tab === 'loss' && <LossTab months={months} />}
      {tab === 'purchases' && <PurchasesTab />}
    </>
  )
}
