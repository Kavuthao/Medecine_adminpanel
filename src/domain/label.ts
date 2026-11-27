import type { MealTiming } from '@/schemas'

type DoseFields = { dose_qty: number; times_per_day: number; days: number; meal_timing: MealTiming }

const FRACTIONS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' }

export function formatDose(n: number): string {
  const whole = Math.floor(n)
  const frac = FRACTIONS[String(Math.round((n - whole) * 100) / 100)]
  if (frac) return whole ? `${whole}${frac}` : frac
  return String(n)
}

const MEAL = {
  lo: { before: 'ກ່ອນອາຫານ', after: 'ຫຼັງອາຫານ', with: 'ພ້ອມອາຫານ', none: '' },
  en: { before: 'before meals', after: 'after meals', with: 'with meals', none: '' },
} as const

export function buildDosageText(item: DoseFields, unitName: string, lang: 'lo' | 'en'): string {
  const dose = formatDose(item.dose_qty)
  const meal = MEAL[lang][item.meal_timing]
  const parts =
    lang === 'lo'
      ? [`ກິນເທື່ອລະ ${dose} ${unitName}`, `ວັນລະ ${item.times_per_day} ເທື່ອ`, meal, `${item.days} ມື້`]
      : [
          `Take ${dose} ${unitName}`,
          `${item.times_per_day} ${item.times_per_day === 1 ? 'time' : 'times'} a day`,
          meal,
          `for ${item.days} ${item.days === 1 ? 'day' : 'days'}`,
        ]
  return parts.filter(Boolean).join(', ')
}
