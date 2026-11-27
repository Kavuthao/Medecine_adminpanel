import dayjs from 'dayjs'
import { Camera, Check, Printer, RotateCcw, ScanBarcode, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { apiError } from '@/api/client'
import { useDispense, usePrescription, useResetScan, useScan, useSettings } from '@/api/hooks'
import type { PrescriptionItemDetail, ScanResponse } from '@/api/types'
import { LotChip } from '@/components/LotChip'
import { PageHeader } from '@/components/PageHeader'
import { RxStatus } from '@/components/RxStatus'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { buildDosageText } from '@/domain/label'
import { lotStatus } from '@/domain/lots'
import { PrintLabels } from '@/features/labels/PrintLabels'
import { beep } from '@/lib/beep'
import { cn } from '@/lib/utils'
import { useUi } from '@/stores/ui'
import { CameraScanner } from './CameraScanner'
import { useScannerInput } from './useScannerInput'

type Notice = { tone: 'ok' | 'info'; text: string } | null
type Blocking = { title: string; body: string } | null

/** Group split rows back per drug so the checklist shows one line per prescribed drug. */
function groupByDrug(items: PrescriptionItemDetail[]) {
  const map = new Map<number, PrescriptionItemDetail[]>()
  for (const i of items) map.set(i.drug_id, [...(map.get(i.drug_id) ?? []), i])
  return [...map.values()]
}

export default function DispensePage() {
  const { t } = useTranslation()
  const id = Number(useParams().id)
  const lang = useUi((s) => s.lang)
  const { data, isLoading } = usePrescription(id)
  const { data: settings } = useSettings()
  const scan = useScan(id)
  const resetScan = useResetScan(id)
  const dispense = useDispense(id)
  const inputRef = useRef<HTMLInputElement>(null)
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState<Notice>(null)
  const [blocking, setBlocking] = useState<Blocking>(null)
  const [camera, setCamera] = useState(false)
  const [dispenseError, setDispenseError] = useState<string | null>(null)
  const today = dayjs().format('YYYY-MM-DD')

  const pending = data?.prescription.status === 'pending'
  const items = data?.items ?? []
  const done = items.filter((i) => i.is_scanned).length
  const allScanned = items.length > 0 && done === items.length

  const handleResult = useCallback(
    (r: ScanResponse, raw: string) => {
      const scannedName = r.scanned ? `${r.scanned.name} ${r.scanned.strength}` : raw
      switch (r.result) {
        case 'match':
          beep('ok')
          setNotice({ tone: 'ok', text: t('dispense.match', { name: scannedName }) })
          break
        case 'already_scanned':
          beep('ok')
          setNotice({ tone: 'info', text: t('dispense.alreadyScanned', { name: scannedName }) })
          break
        case 'wrong_strength':
          beep('error')
          setBlocking({
            title: t('dispense.wrongStrength'),
            body: t('dispense.wrongStrengthBody', {
              expected: `${r.expected?.drug_name} ${r.expected?.strength}`,
              scanned: scannedName,
            }),
          })
          break
        case 'wrong_drug':
          beep('error')
          setBlocking({ title: t('dispense.wrongDrug'), body: t('dispense.wrongDrugBody', { scanned: scannedName }) })
          break
        case 'unknown_barcode':
          beep('error')
          setBlocking({ title: t('dispense.wrongDrug'), body: t('dispense.unknownBarcode', { code: raw }) })
          break
      }
    },
    [t],
  )

  const submit = useCallback(
    async (raw: string) => {
      const value = raw.trim()
      if (!value || !pending) return
      setCode('')
      setNotice(null)
      try {
        handleResult(await scan.mutateAsync(value), value)
      } catch (e) {
        setNotice({ tone: 'info', text: apiError(e).message })
      }
    },
    [handleResult, pending, scan],
  )

  useScannerInput(submit, { enabled: pending && !blocking && !camera })

  useEffect(() => {
    if (pending && !blocking && !camera) inputRef.current?.focus()
  }, [pending, blocking, camera, done])

  async function confirm() {
    setDispenseError(null)
    try {
      await dispense.mutateAsync()
    } catch (e) {
      const err = apiError(e)
      setDispenseError(
        err.code === 'insufficient_stock'
          ? t('dispense.insufficient', { name: err.drug_name, available: err.available, requested: err.requested })
          : err.message,
      )
    }
  }

  if (isLoading || !data) return <Skeleton className="h-96 w-full rounded-xl" />
  const { prescription: rx, patient } = data
  const groups = groupByDrug(items)

  return (
    <>
      <PageHeader
        meta={
          <Link to="/dispense" className="hover:text-foreground">
            {t('dispense.title')}
          </Link>
        }
        title={patient.full_name}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-xs">{rx.prescription_no}</span>
            <RxStatus status={rx.status} />
            <span>{rx.doctor_name}</span>
          </span>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-4">
          {pending && (
            <div className="rounded-xl border bg-card p-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  submit(code)
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <ScanBarcode
                    className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
                    strokeWidth={1.5}
                    aria-hidden
                  />
                  <Input
                    ref={inputRef}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    aria-label={t('dispense.scanHere')}
                    placeholder={t('dispense.scanHere')}
                    autoComplete="off"
                    inputMode="numeric"
                    className="h-12 pl-11 font-mono text-base"
                  />
                </div>
                <Button type="button" variant="outline" className="h-12" onClick={() => setCamera(true)}>
                  <Camera strokeWidth={1.5} /> <span className="hidden sm:inline">{t('dispense.camera')}</span>
                </Button>
              </form>
              <div className="mt-2 flex min-h-5 items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">{t('dispense.scanHint')}</span>
                {notice && (
                  <span role="status" className={cn('truncate', notice.tone === 'ok' ? 'text-positive' : 'text-text-secondary')}>
                    {notice.text}
                  </span>
                )}
              </div>
            </div>
          )}

          <ul className="flex flex-col gap-2">
            {groups.map((rows) => {
              const head = rows[0]
              const scanned = rows.every((r) => r.is_scanned)
              const qty = rows.reduce((a, r) => a + r.total_qty, 0)
              return (
                <li
                  key={head.drug_id}
                  className={cn(
                    'flex items-center gap-4 rounded-xl border bg-card px-5 py-4 transition-colors',
                    scanned && pending && 'border-positive/40 bg-positive/[0.04]',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-7 shrink-0 place-items-center rounded-full border',
                      scanned ? 'border-transparent bg-positive text-white' : 'border-dashed text-muted-foreground',
                    )}
                    aria-label={scanned ? t('dispense.scanned') : t('dispense.notScanned')}
                    role="img"
                  >
                    {scanned && <Check className="size-4" strokeWidth={2} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div>
                      <span className="font-medium">{head.drug_name}</span>{' '}
                      <span className="text-text-secondary">{head.strength}</span>
                    </div>
                    <div className="text-sm text-text-secondary">{buildDosageText(head, head.unit_name, lang)}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{head.barcode}</span>
                      {rows.map(
                        (r) =>
                          r.lot_no &&
                          r.expiry_date && (
                            <LotChip
                              key={r.id}
                              lotNo={r.lot_no}
                              expiry={r.expiry_date}
                              status={lotStatus(r.expiry_date, today, settings?.expiry_alert_days ?? 90)}
                            />
                          ),
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-lg font-medium tabular">{qty}</div>
                    <div className="text-xs text-muted-foreground">{head.unit_name}</div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
          <div className="rounded-xl border bg-card p-5">
            {pending ? (
              <>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-text-secondary">{t('dispense.progress', { done, total: items.length })}</span>
                  <span className="font-mono text-xs text-muted-foreground tabular">
                    {items.length ? Math.round((done / items.length) * 100) : 0}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-positive transition-[width] duration-300"
                    style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }}
                  />
                </div>
                <Button className="mt-5 h-11 w-full" disabled={!allScanned || dispense.isPending} onClick={confirm}>
                  {t('dispense.confirm')}
                </Button>
                <p className="mt-2 text-xs text-muted-foreground">{t('dispense.confirmHint')}</p>
                {dispenseError && (
                  <p role="alert" className="mt-3 text-sm text-negative">
                    {dispenseError}
                  </p>
                )}
                {done > 0 && (
                  <Button variant="ghost" size="sm" className="mt-3 -ml-2" onClick={() => resetScan.mutate()}>
                    <RotateCcw strokeWidth={1.5} /> {t('dispense.resetScan')}
                  </Button>
                )}
              </>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2 text-sm">
                  <span className="grid size-6 place-items-center rounded-full bg-positive text-white">
                    <Check className="size-3.5" strokeWidth={2} />
                  </span>
                  {rx.status === 'dispensed' ? t('dispense.dispensed') : t(`rx.status.${rx.status}`)}
                </div>
                {rx.status === 'dispensed' && settings && (
                  <PrintLabels detail={data} settings={settings} lang={lang}>
                    <Printer strokeWidth={1.5} /> {t('dispense.printLabels')}
                  </PrintLabels>
                )}
                <Button asChild variant="outline">
                  <Link to="/dispense">{t('dispense.queue')}</Link>
                </Button>
              </div>
            )}
          </div>
        </aside>
      </div>

      <CameraScanner open={camera} onOpenChange={setCamera} onScan={submit} />

      <AlertDialog open={!!blocking} onOpenChange={(o) => !o && setBlocking(null)}>
        <AlertDialogContent className="border-negative/40">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-negative">
              <TriangleAlert className="size-5" strokeWidth={1.5} aria-hidden />
              {blocking?.title}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base text-foreground">{blocking?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction className="bg-negative text-white hover:bg-negative/90" onClick={() => setBlocking(null)}>
              {t('dispense.acknowledge')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
