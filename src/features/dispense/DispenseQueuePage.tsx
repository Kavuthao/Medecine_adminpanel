import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { ChevronRight, Inbox } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { usePrescriptions } from '@/api/hooks'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { formatKip } from '@/lib/format'

dayjs.extend(relativeTime)

export default function DispenseQueuePage() {
  const { t } = useTranslation()
  const { data, isLoading } = usePrescriptions({ status: 'pending' })
  const rows = [...(data ?? [])].reverse() // oldest first: first come, first served

  return (
    <>
      <PageHeader title={t('dispense.queue')} description={t('dispense.scanHint')} />
      <div className="rounded-xl border bg-card">
        {isLoading && (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        )}
        {!isLoading && rows.length === 0 && <EmptyState icon={Inbox} title={t('dispense.queueEmpty')} />}
        <ul>
          {rows.map((rx, i) => (
            <li key={rx.id} className="border-b last:border-0">
              <Link
                to={`/dispense/${rx.id}`}
                className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-secondary/60"
              >
                <span className="w-6 font-mono text-xs text-muted-foreground tabular">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{rx.patient_name}</div>
                  <div className="text-xs text-muted-foreground">
                    <span className="font-mono">{rx.prescription_no}</span> · {rx.doctor_name}
                  </div>
                </div>
                <div className="hidden text-right text-sm sm:block">
                  <div className="tabular">{t('common.rows', { count: rx.item_count })}</div>
                  <div className="text-xs text-muted-foreground tabular">{formatKip(rx.total_amount)}</div>
                </div>
                <div className="w-28 text-right text-xs text-muted-foreground">{dayjs(rx.created_at).fromNow()}</div>
                <ChevronRight className="size-4 text-muted-foreground" strokeWidth={1.5} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
