import { useTranslation } from 'react-i18next'
import type { LotStatus } from '@/domain/lots'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const DOT: Record<LotStatus, string> = {
  ok: 'bg-positive',
  near: 'bg-warning',
  expired: 'bg-negative',
}

/** Signature detail: a lot stamp — lot number + expiry in mono inside a dashed stamp edge, with an expiry status dot. */
export function LotChip({
  lotNo,
  expiry,
  status,
  className,
  showDate = true,
}: {
  lotNo: string
  expiry: string
  status: LotStatus
  className?: string
  showDate?: boolean
}) {
  const { t } = useTranslation()
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-[5px] border border-dashed border-foreground/25 bg-card px-2 font-mono text-xs whitespace-nowrap text-text-secondary',
        className,
      )}
      title={`${t('stock.lotNo')} ${lotNo} · ${t('stock.expiry')} ${formatDate(expiry)} · ${t(`stock.lotStatus.${status}`)}`}
    >
      <span className={cn('size-1.5 shrink-0 rounded-full', DOT[status])} aria-hidden />
      <span className="text-foreground">{lotNo}</span>
      {showDate && <span className={cn(status === 'expired' && 'text-negative')}>{formatDate(expiry)}</span>}
      <span className="sr-only">{t(`stock.lotStatus.${status}`)}</span>
    </span>
  )
}

export function StatusDot({ tone }: { tone: 'positive' | 'warning' | 'negative' | 'muted' }) {
  const c = {
    positive: 'bg-positive',
    warning: 'bg-warning',
    negative: 'bg-negative',
    muted: 'bg-muted-foreground/60',
  }[tone]
  return <span className={cn('inline-block size-1.5 shrink-0 rounded-full', c)} aria-hidden />
}
