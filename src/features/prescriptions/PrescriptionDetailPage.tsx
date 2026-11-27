import dayjs from 'dayjs'
import { Ban, Printer, ScanBarcode } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { useCancelPrescription, usePrescription, useSettings } from '@/api/hooks'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LotChip } from '@/components/LotChip'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { RxStatus } from '@/components/RxStatus'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { buildDosageText } from '@/domain/label'
import { lotStatus } from '@/domain/lots'
import { PrintLabels } from '@/features/labels/PrintLabels'
import { formatDateTime, formatKip } from '@/lib/format'
import { useAuth } from '@/stores/auth'
import { useUi } from '@/stores/ui'

export default function PrescriptionDetailPage() {
  const { t } = useTranslation()
  const id = Number(useParams().id)
  const lang = useUi((s) => s.lang)
  const can = useAuth((s) => s.can)
  const { data, isLoading } = usePrescription(id)
  const { data: settings } = useSettings()
  const cancel = useCancelPrescription()
  const [confirmCancel, setConfirmCancel] = useState(false)
  const today = dayjs().format('YYYY-MM-DD')

  if (isLoading || !data) return <Skeleton className="h-64 w-full rounded-xl" />
  const { prescription: rx, patient, items } = data
  const age = dayjs().year() - patient.birth_year

  return (
    <>
      <PageHeader
        meta={
          <Link to="/prescriptions" className="hover:text-foreground">
            {t('rx.title')}
          </Link>
        }
        title={<span className="font-mono">{rx.prescription_no}</span>}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <RxStatus status={rx.status} />
            <span>{formatDateTime(rx.created_at)}</span>
            <span>{rx.doctor_name}</span>
          </span>
        }
        actions={
          <>
            {rx.status === 'pending' && (can('prescriptions.write') || can('dispense')) && (
              <Button variant="outline" onClick={() => setConfirmCancel(true)}>
                <Ban strokeWidth={1.5} /> {t('rx.cancelRx')}
              </Button>
            )}
            {rx.status === 'pending' && can('dispense') && (
              <Button asChild>
                <Link to={`/dispense/${rx.id}`}>
                  <ScanBarcode strokeWidth={1.5} /> {t('dispense.start')}
                </Link>
              </Button>
            )}
            {rx.status === 'dispensed' && settings && can('dispense') && (
              <PrintLabels detail={data} settings={settings} lang={lang}>
                <Printer strokeWidth={1.5} /> {t('dispense.printLabels')}
              </PrintLabels>
            )}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel title={t('rx.items')} bodyClassName="px-0 pb-0">
          <ul>
            {items.map((i) => (
              <li key={i.id} className="flex flex-col gap-1 border-t px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  <div>
                    <span className="font-medium">{i.drug_name}</span> <span className="text-text-secondary">{i.strength}</span>
                  </div>
                  <div className="text-sm text-text-secondary">{buildDosageText(i, i.unit_name, lang)}</div>
                  {i.note && <div className="text-xs text-muted-foreground">{i.note}</div>}
                </div>
                {i.lot_no && i.expiry_date && (
                  <LotChip lotNo={i.lot_no} expiry={i.expiry_date} status={lotStatus(i.expiry_date, today, settings?.expiry_alert_days ?? 90)} />
                )}
                <div className="w-28 text-right font-mono text-sm tabular">
                  {i.total_qty} <span className="text-xs text-muted-foreground">{i.unit_name}</span>
                </div>
                <div className="w-28 text-right text-sm tabular">{formatKip(i.total_qty * i.sell_price)}</div>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t px-5 py-3.5 text-sm">
            <span className="text-text-secondary">{t('common.total')}</span>
            <span className="font-medium tabular">{formatKip(rx.total_amount)}</span>
          </div>
        </Panel>

        <Panel title={t('rx.patient')}>
          <dl className="grid gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">{t('auth.fullName')}</dt>
              <dd className="font-medium">{patient.full_name}</dd>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs text-muted-foreground">{t('patient.gender')}</dt>
                <dd>{t(`patient.genders.${patient.gender}`)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t('patient.age')}</dt>
                <dd className="tabular">{age}</dd>
              </div>
            </div>
            {patient.phone && (
              <div>
                <dt className="text-xs text-muted-foreground">{t('common.phone')}</dt>
                <dd className="font-mono text-xs">{patient.phone}</dd>
              </div>
            )}
            {data.dispenser && (
              <div className="border-t pt-3">
                <dt className="text-xs text-muted-foreground">{t('rx.dispensedBy')}</dt>
                <dd>{data.dispenser.full_name}</dd>
                <dd className="text-xs text-muted-foreground">{rx.dispensed_at && formatDateTime(rx.dispensed_at)}</dd>
              </div>
            )}
          </dl>
        </Panel>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t('rx.cancelConfirm', { no: rx.prescription_no })}
        destructive
        confirmLabel={t('rx.cancelRx')}
        onConfirm={() => cancel.mutate(rx.id)}
      />
    </>
  )
}
