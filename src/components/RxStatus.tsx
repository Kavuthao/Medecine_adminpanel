import { useTranslation } from 'react-i18next'
import type { PrescriptionStatus } from '@/schemas'
import { StatusDot } from './LotChip'

const TONE = { pending: 'warning', dispensed: 'positive', cancelled: 'muted' } as const

export function RxStatus({ status }: { status: PrescriptionStatus }) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-text-secondary">
      <StatusDot tone={TONE[status]} />
      {t(`rx.status.${status}`)}
    </span>
  )
}
