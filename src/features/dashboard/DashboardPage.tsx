import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { ArrowRight, ChevronRight, Plus, ScanBarcode } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { DashboardResponse } from '@/api/types'
import { useDashboard, usePrescriptions } from '@/api/hooks'
import { LotChip } from '@/components/LotChip'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ProfitChart } from '@/features/reports/ProfitChart'
import { formatKip, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'

dayjs.extend(relativeTime)

const QUEUE_ROWS = 4

/** The counter: who is waiting for their medicine right now. The first thing a pharmacist acts on. */
function CounterPanel({ data }: { data: DashboardResponse }) {
  const { t } = useTranslation()
  const can = useAuth((s) => s.can)
  const canDispense = can('dispense')
  const { data: pending, isLoading } = usePrescriptions({ status: 'pending' })
  const queue = [...(pending ?? [])].reverse() // oldest first
  const shown = queue.slice(0, QUEUE_ROWS)

  return (
    <section className="bg-card flex min-w-0 flex-col rounded-xl border">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 px-6 pt-5 pb-4">
        <div>
          <h2 className="text-text-secondary text-sm">{t('dashboard.pending')}</h2>
          <div className="mt-1 flex items-baseline gap-3">
            <span
              data-testid="stat-pending"
              className="tabular text-[44px] leading-none font-medium"
            >
              {formatNumber(data.pending)}
            </span>
            <span className="text-muted-foreground text-sm">
              <span>{t('dashboard.todayRx')}</span>{' '}
              <span data-testid="stat-today" className="text-foreground tabular">
                {formatNumber(data.today_prescriptions)}
              </span>
            </span>
          </div>
        </div>
        {canDispense && (
          <Button asChild variant="ghost" size="sm">
            <Link to="/dispense">
              {t('dashboard.viewAll')} <ArrowRight strokeWidth={1.5} />
            </Link>
          </Button>
        )}
      </header>

      {isLoading ? (
        <div className="flex flex-col gap-2 px-6 pb-5">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="text-muted-foreground border-t px-6 py-8 text-sm">
          {t('dashboard.queueEmpty')}
        </p>
      ) : (
        <ol className="border-t">
          {shown.map((rx, i) => (
            <li key={rx.id} className="border-b last:border-0">
              <Link
                to={canDispense ? `/dispense/${rx.id}` : `/prescriptions/${rx.id}`}
                className={cn(
                  'group hover:bg-secondary/60 flex items-center gap-4 px-6 py-3 transition-colors',
                  i === 0 && 'bg-primary/[0.04]',
                )}
              >
                <span
                  className={cn(
                    'tabular ring-border grid size-8 shrink-0 place-items-center rounded-lg font-mono text-xs ring-1 ring-inset',
                    i === 0 ? 'bg-primary text-primary-foreground ring-0' : 'text-text-secondary',
                  )}
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{rx.patient_name}</div>
                  <div className="text-muted-foreground truncate text-xs">
                    <span className="font-mono">{rx.prescription_no}</span> · {rx.doctor_name} ·{' '}
                    {t('common.rows', { count: rx.item_count })}
                  </div>
                </div>
                <span className="text-muted-foreground hidden text-xs sm:block">
                  {dayjs(rx.created_at).fromNow()}
                </span>
                {i === 0 && canDispense ? (
                  <span className="bg-primary text-primary-foreground inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-opacity group-hover:opacity-90">
                    <ScanBarcode className="size-4" strokeWidth={1.5} aria-hidden />
                    {t('dashboard.start')}
                  </span>
                ) : (
                  <ChevronRight
                    className="text-muted-foreground size-4"
                    strokeWidth={1.5}
                    aria-hidden
                  />
                )}
              </Link>
            </li>
          ))}
        </ol>
      )}
      {queue.length > QUEUE_ROWS && (
        <p className="text-muted-foreground border-t px-6 py-3 text-xs">
          {t('dashboard.more', { count: queue.length - QUEUE_ROWS })}
        </p>
      )}
    </section>
  )
}

function StockRow({
  label,
  value,
  to,
  testId,
}: {
  label: string
  value: number
  to?: string
  testId: string
}) {
  const body = (
    <>
      <span className="text-text-secondary flex-1 text-sm">{label}</span>
      <span
        data-testid={testId}
        className={cn(
          'tabular text-[28px] leading-none font-medium',
          value > 0 ? 'text-warning' : 'text-foreground',
        )}
      >
        {formatNumber(value)}
      </span>
      {to && (
        <ChevronRight className="text-muted-foreground size-4" strokeWidth={1.5} aria-hidden />
      )}
    </>
  )
  const cls = 'flex items-center gap-3 border-t px-6 py-4'
  return to ? (
    <Link to={to} className={cn(cls, 'hover:bg-secondary/60 transition-colors')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export default function DashboardPage() {
  const { t } = useTranslation()
  const can = useAuth((s) => s.can)
  const { data, isLoading } = useDashboard()
  const showMoney = can('reports.view')
  const change = data ? data.profit_this_month - data.profit_last_month : 0

  return (
    <>
      <PageHeader
        title={dayjs().format('D MMMM YYYY')}
        meta={t('dashboard.title')}
        actions={
          can('prescriptions.write') && (
            <Button asChild>
              <Link to="/prescriptions/new">
                <Plus strokeWidth={1.5} /> {t('dashboard.newRx')}
              </Link>
            </Button>
          )
        }
      />

      {isLoading || !data ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-6">
            <CounterPanel data={data} />
            {showMoney && (
              <Panel
                title={t('dashboard.profitTitle')}
                description={t('dashboard.profitHint')}
                actions={
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/reports">
                      {t('dashboard.viewAll')} <ArrowRight strokeWidth={1.5} />
                    </Link>
                  </Button>
                }
              >
                <div className="mb-6 flex flex-wrap gap-x-12 gap-y-3">
                  <div>
                    <div className="text-muted-foreground text-xs">
                      {t('dashboard.profitThisMonth')}
                    </div>
                    <div className="tabular mt-1 text-[28px] leading-tight font-medium">
                      {formatKip(data.profit_this_month)}
                    </div>
                    <div
                      className={cn(
                        'tabular mt-1 text-xs',
                        change >= 0 ? 'text-positive' : 'text-negative',
                      )}
                    >
                      {change >= 0 ? '+' : '−'}
                      {formatKip(Math.abs(change))}{' '}
                      <span className="text-muted-foreground">{t('common.vsLastMonth')}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">
                      {t('dashboard.revenueThisMonth')}
                    </div>
                    <div className="text-text-secondary tabular mt-1 text-[28px] leading-tight font-medium">
                      {formatKip(data.revenue_this_month)}
                    </div>
                  </div>
                </div>
                <ProfitChart data={data.profit_by_month} height={280} />
              </Panel>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <section className="bg-card rounded-xl border">
              <header className="px-6 pt-5 pb-4">
                <h2 className="text-[15px] font-medium">{t('dashboard.stockTitle')}</h2>
              </header>
              <StockRow
                testId="stat-near"
                label={t('dashboard.nearExpiry')}
                value={data.near_expiry_lots}
                to={can('stock.read') ? '/stock/alerts' : undefined}
              />
              <StockRow
                testId="stat-low"
                label={t('dashboard.lowStock')}
                value={data.low_stock}
                to={can('stock.read') ? '/stock/alerts' : undefined}
              />
            </section>
            <Panel
              title={t('dashboard.expiring')}
              description={t('dashboard.expiringHint')}
              bodyClassName="px-0 pb-1"
              actions={
                can('stock.read') && (
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/stock/alerts">
                      {t('dashboard.viewAll')} <ArrowRight strokeWidth={1.5} />
                    </Link>
                  </Button>
                )
              }
            >
              <ul>
                {data.expiring.map((l) => (
                  <li
                    key={l.id}
                    data-testid="expiring-row"
                    className="flex items-center gap-3 border-t px-5 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm">
                        <span className="font-medium">{l.drug_name}</span>{' '}
                        <span className="text-text-secondary">{l.strength}</span>
                      </div>
                      <div className="mt-1.5">
                        <LotChip lotNo={l.lot_no} expiry={l.expiry_date} status={l.status} />
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="tabular font-mono text-sm">
                        {formatNumber(l.qty_remaining)}
                      </div>
                      <div
                        className={cn(
                          'text-xs',
                          l.status === 'expired' ? 'text-negative' : 'text-warning',
                        )}
                      >
                        {l.days_left < 0
                          ? t('stock.expiredAgo', { count: -l.days_left })
                          : t('stock.daysLeft', { count: l.days_left })}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </div>
      )}
    </>
  )
}
