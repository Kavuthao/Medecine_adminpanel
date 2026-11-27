import { buildDosageText, formatDose } from '@/domain/label'
import type { ClinicSettings, MealTiming } from '@/schemas'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import lo from '@/i18n/lo'
import en from '@/i18n/en'

export type DrugLabelProps = {
  lang: 'lo' | 'en'
  clinic: Pick<ClinicSettings, 'clinic_name' | 'phone' | 'address' | 'logo_url'>
  patientName: string
  drugName: string
  genericName?: string
  strength: string
  unitName: string
  dose: { dose_qty: number; times_per_day: number; days: number; meal_timing: MealTiming }
  qty: number
  note?: string
  lotNo?: string | null
  expiry?: string | null
  date: string
  scale?: number
  /** print mode: no shadow, no envelope rounding */
  print?: boolean
  className?: string
}

/**
 * The pill-envelope label (80 × 50 mm). It is a physical object, so it stays on white paper
 * in both themes. Sizes are in mm/pt so the printout matches the preview.
 */
export function DrugLabel(p: DrugLabelProps) {
  const dict = p.lang === 'lo' ? lo : en
  const mealText = p.dose.meal_timing === 'none' ? null : dict.rx.mealTiming[p.dose.meal_timing]
  const complete = p.dose.dose_qty > 0 && p.dose.times_per_day > 0 && p.dose.days > 0
  const dosage = complete ? buildDosageText({ ...p.dose, meal_timing: 'none' }, p.unitName, p.lang) : '—'
  const scale = p.scale ?? 1

  return (
    <div
      style={{ width: `${80 * scale}mm`, height: `${50 * scale}mm` }}
      className={cn('shrink-0', p.className)}
      aria-label={`${p.drugName} ${p.strength}: ${buildDosageText(p.dose, p.unitName, p.lang)}`}
    >
      <div
        style={{ width: '80mm', height: '50mm', transform: `scale(${scale})`, transformOrigin: 'top left' }}
        className={cn(
          'relative flex flex-col overflow-hidden bg-[#fdfdfb] font-sans text-[#1b1b1b]',
          !p.print &&
            'rounded-[2.5mm] shadow-[0_1px_1px_rgba(0,0,0,0.06),0_8px_24px_-6px_rgba(0,0,0,0.18)] ring-1 ring-black/[0.06]',
        )}
      >
        {/* zip-lock band of the envelope */}
        {!p.print && (
          <div className="flex h-[3.2mm] items-center gap-[0.8mm] border-b border-black/[0.06] bg-[#f3f3ef] px-[3mm]">
            <div className="h-[0.5mm] flex-1 rounded-full bg-[#15803d]/70" />
            <div className="h-[0.5mm] flex-1 rounded-full bg-[#15803d]/70" />
          </div>
        )}

        <div className="flex flex-1 flex-col px-[3.2mm] pt-[2mm] pb-[2.2mm]">
          <div className="flex items-start justify-between gap-[2mm] border-b border-dashed border-black/15 pb-[1.4mm]">
            <div className="flex min-w-0 items-center gap-[1.5mm]">
              {p.clinic.logo_url && (
                <img src={p.clinic.logo_url} alt="" className="h-[5mm] w-[5mm] shrink-0 object-contain" />
              )}
              <div className="min-w-0 leading-[1.15]">
                <div className="truncate text-[7.5pt] font-semibold">{p.clinic.clinic_name}</div>
                <div className="truncate text-[5.5pt] text-black/55">
                  {p.clinic.phone}
                  {p.clinic.address ? ` · ${p.clinic.address}` : ''}
                </div>
              </div>
            </div>
            <div className="shrink-0 text-right font-mono text-[5.5pt] leading-[1.3] text-black/55">
              {formatDate(p.date)}
            </div>
          </div>

          <div className="mt-[1.4mm] flex items-baseline justify-between gap-[2mm] text-[6pt] leading-tight">
            <span className="truncate">
              <span className="text-black/50">{dict.label.for} </span>
              <span className="font-medium">{p.patientName || '—'}</span>
            </span>
            <span className="shrink-0 font-mono">
              <span className="text-black/50">{dict.label.qty} </span>
              <span className="font-medium">
                {p.qty > 0 ? `${p.qty} ${p.unitName}` : '—'}
              </span>
            </span>
          </div>

          <div className="mt-[1.2mm] leading-[1.1]">
            <span className="text-[12pt] font-semibold">{p.drugName || '—'}</span>
            <span className="ml-[1.2mm] text-[7pt] text-black/60">
              {p.strength}
              {p.genericName && p.genericName !== p.drugName ? ` · ${p.genericName}` : ''}
            </span>
          </div>

          <div className="mt-[2mm] flex items-stretch gap-[2mm]">
            <div className="flex-1 text-[10pt] leading-[1.3] font-medium">{dosage}</div>
            {mealText && (
              <div className="flex shrink-0 items-center rounded-[1.2mm] border border-[#15803d]/50 px-[1.8mm] text-[8.5pt] font-semibold text-[#126b33]">
                {mealText}
              </div>
            )}
          </div>

          {p.note && <div className="mt-[1mm] line-clamp-1 text-[6.5pt] text-black/70">{p.note}</div>}

          <div className="mt-auto flex items-end justify-between gap-[2mm] pt-[1mm]">
            <span className="truncate text-[5pt] text-black/45">{dict.label.keep}</span>
            {p.lotNo && (
              <span className="shrink-0 font-mono text-[5.5pt] text-black/60">
                {dict.label.lot} {p.lotNo} · {dict.label.exp} {p.expiry ? formatDate(p.expiry) : ''}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export { formatDose }
