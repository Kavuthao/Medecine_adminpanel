import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { usePrescriptions } from '@/api/hooks'
import type { PrescriptionRow } from '@/api/types'
import { DataTable, type Col } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { RxStatus } from '@/components/RxStatus'
import { Button } from '@/components/ui/button'
import { formatDateTime, formatKip } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { PrescriptionStatus } from '@/schemas'
import { useAuth } from '@/stores/auth'

const STATUSES: (PrescriptionStatus | 'all')[] = ['all', 'pending', 'dispensed', 'cancelled']

export function StatusTabs({ value, onChange }: { value: PrescriptionStatus | 'all'; onChange: (s: PrescriptionStatus | 'all') => void }) {
  const { t } = useTranslation()
  return (
    <div role="tablist" className="flex h-9 items-center rounded-lg bg-secondary p-0.5 text-sm">
      {STATUSES.map((s) => (
        <button
          key={s}
          role="tab"
          type="button"
          aria-selected={value === s}
          onClick={() => onChange(s)}
          className={cn(
            'h-8 rounded-md px-3 text-text-secondary transition-colors hover:text-foreground',
            value === s && 'bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)] dark:bg-background',
          )}
        >
          {s === 'all' ? t('common.all') : t(`rx.status.${s}`)}
        </button>
      ))}
    </div>
  )
}

export default function PrescriptionsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const canWrite = useAuth((s) => s.can('prescriptions.write'))
  const [status, setStatus] = useState<PrescriptionStatus | 'all'>('all')
  const { data, isLoading } = usePrescriptions(status === 'all' ? undefined : { status })

  const columns = useMemo<Col<PrescriptionRow>[]>(
    () => [
      { accessorKey: 'prescription_no', header: t('rx.no'), cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<string>()}</span> },
      { accessorKey: 'patient_name', header: t('rx.patient'), cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span> },
      { accessorKey: 'doctor_name', header: t('rx.doctor'), cell: ({ getValue }) => <span className="text-text-secondary">{getValue<string>()}</span> },
      { accessorKey: 'created_at', header: t('rx.createdAt'), enableGlobalFilter: false, cell: ({ getValue }) => <span className="text-text-secondary tabular">{formatDateTime(getValue<string>())}</span> },
      { accessorKey: 'item_count', header: t('rx.items'), meta: { align: 'right' }, enableGlobalFilter: false },
      { accessorKey: 'total_amount', header: t('rx.amount'), meta: { align: 'right' }, enableGlobalFilter: false, cell: ({ getValue }) => formatKip(getValue<number>()) },
      { accessorKey: 'status', header: t('common.status'), enableGlobalFilter: false, cell: ({ getValue }) => <RxStatus status={getValue<PrescriptionStatus>()} /> },
    ],
    [t],
  )

  return (
    <>
      <PageHeader
        title={t('rx.title')}
        actions={
          canWrite && (
            <Button asChild>
              <Link to="/prescriptions/new">
                <Plus strokeWidth={1.5} /> {t('rx.new')}
              </Link>
            </Button>
          )
        }
      />
      <DataTable
        columns={columns}
        data={data}
        loading={isLoading}
        searchPlaceholder={`${t('rx.no')}, ${t('rx.patient')}`}
        toolbar={<StatusTabs value={status} onChange={setStatus} />}
        onRowClick={(r) => navigate(`/prescriptions/${r.id}`)}
      />
    </>
  )
}
