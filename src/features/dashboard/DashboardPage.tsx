import dayjs from 'dayjs'
import { ArrowRight, Plus, ScanBarcode } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useDashboard } from '@/api/hooks'
import { LotChip } from '@/components/LotChip'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ProfitChart } from '@/features/reports/ProfitChart'
import { formatKip, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'

function Stat({ label, value, to, tone, testId, hint }: { label: string; value: ReactNode; to?: string; tone?: 'warning' | 'negative'; testId: string; hint?: ReactNode }) {
  const body = (
    <>
      <div className="text-sm text-text-secondary">{label}</div>
      <div
        data-testid={testId}
        className={cn('mt-3 text-[30px] leading-none font-medium tabular', tone === 'warning' && 'text-warning', tone === 'negative' && 'text-negative')}
      >
        {value}
      </div>
      {hint && <div className="mt-2 text-xs text-muted-foreground">{hint}</div>}
    </>
  )
  const cls = 'rounded-xl border bg-card px-5 py-4'
  return to ? (
    <Link to={to} className={cn(cls, 'block transition-colors hover:border-foreground/20')}>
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

  const change = data ? data.profit_this_month - data.profit_last_month : 0

  return (
    <>
      <PageHeader
        title={dayjs().format('D MMMM YYYY')}
        meta={t('dashboard.title')}
        actions={
          <>
            {can('dispense') && (
              <Button asChild variant="outline">
                <Link to="/dispense">
                  <ScanBarcode strokeWidth={1.5} /> {t('dashboard.goDispense')}
                </Link>
              </Button>
            )}
            {can('prescriptions.write') && (
              <Button asChild>
                <Link to="/prescriptions/new">
                  <Plus strokeWidth={1.5} /> {t('dashboard.newRx')}
                </Link>
              </Button>
            )}
          </>
        }
      />

      {isLoading || !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat testId="stat-today" label={t('dashboard.todayRx')} value={formatNumber(data.today_prescriptions)} to={can('prescriptions.read') ? '/prescriptions' : undefined} />
            <Stat testId="stat-pending" label={t('dashboard.pending')} value={formatNumber(data.pending)} to={can('dispense') ? '/dispense' : undefined} />
            <Stat
              testId="stat-near"
              label={t('dashboard.nearExpiry')}
              value={formatNumber(data.near_expiry_lots)}
              tone={data.near_expiry_lots ? 'warning' : undefined}
              to={can('stock.read') ? '/stock/alerts' : undefined}
            />
            <Stat
              testId="stat-low"
              label={t('dashboard.lowStock')}
              value={formatNumber(data.low_stock)}
              tone={data.low_stock ? 'warning' : undefined}
              to={can('stock.read') ? '/stock/alerts' : undefined}
            />
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            {can('reports.view') ? (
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
                <div className="mb-5 flex flex-wrap gap-x-10 gap-y-3">
                  <div>
                    <div className="text-xs text-muted-foreground">{t('dashboard.profitThisMonth')}</div>
                    <div className="mt-1 text-2xl font-medium tabular">{formatKip(data.profit_this_month)}</div>
                    <div className={cn('mt-1 text-xs tabular', change >= 0 ? 'text-positive' : 'text-negative')}>
                      {change >= 0 ? '+' : '−'}
                      {formatKip(Math.abs(change))} <span className="text-muted-foreground">{t('common.vsLastMonth')}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">{t('dashboard.revenueThisMonth')}</div>
                    <div className="mt-1 text-2xl font-medium text-text-secondary tabular">{formatKip(data.revenue_this_month)}</div>
                  </div>
                </div>
                <ProfitChart data={data.profit_by_month} />
              </Panel>
            ) : (
              <div />
            )}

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
                  <li key={l.id} data-testid="expiring-row" className="flex items-center gap-3 border-t px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm">
                        <span className="font-medium">{l.drug_name}</span> <span className="text-text-secondary">{l.strength}</span>
                      </div>
                      <div className="mt-1">
                        <LotChip lotNo={l.lot_no} expiry={l.expiry_date} status={l.status} />
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-sm tabular">{formatNumber(l.qty_remaining)}</div>
                      <div className={cn('text-xs', l.status === 'expired' ? 'text-negative' : 'text-warning')}>
                        {l.days_left < 0 ? t('stock.expiredAgo', { count: -l.days_left }) : t('stock.daysLeft', { count: l.days_left })}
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
