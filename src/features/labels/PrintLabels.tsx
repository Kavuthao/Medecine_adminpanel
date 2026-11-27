import { useRef, type ReactNode } from 'react'
import { useReactToPrint } from 'react-to-print'
import type { PrescriptionDetail } from '@/api/types'
import { Button } from '@/components/ui/button'
import type { ClinicSettings } from '@/schemas'
import { DrugLabel } from './DrugLabel'

const PAGE_STYLE = `
  @page { size: 80mm 50mm; margin: 0; }
  html, body { margin: 0; padding: 0; background: white; }
  .label-page { width: 80mm; height: 50mm; page-break-after: always; break-after: page; overflow: hidden; }
  .label-page:last-child { page-break-after: auto; break-after: auto; }
`

/** One 80×50mm label per dispensed item row (each row carries its own lot). */
export function PrintLabels({
  detail,
  settings,
  lang,
  children,
  variant = 'default',
}: {
  detail: PrescriptionDetail
  settings: ClinicSettings
  lang: 'lo' | 'en'
  children: ReactNode
  variant?: 'default' | 'outline'
}) {
  const ref = useRef<HTMLDivElement>(null)
  const print = useReactToPrint({
    contentRef: ref,
    pageStyle: PAGE_STYLE,
    documentTitle: detail.prescription.prescription_no,
  })
  return (
    <>
      <Button variant={variant} onClick={() => print()}>
        {children}
      </Button>
      <div className="hidden">
        <div ref={ref}>
          {detail.items.map((i) => (
            <div key={i.id} className="label-page">
              <DrugLabel
                print
                lang={lang}
                clinic={settings}
                patientName={detail.patient.full_name}
                drugName={i.drug_name}
                genericName={i.generic_name}
                strength={i.strength}
                unitName={i.unit_name}
                dose={i}
                qty={i.total_qty}
                note={i.note}
                lotNo={i.lot_no}
                expiry={i.expiry_date}
                date={detail.prescription.dispensed_at ?? detail.prescription.created_at}
              />
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
