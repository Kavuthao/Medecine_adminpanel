import { buildDosageText } from './label'

const item = { dose_qty: 1, times_per_day: 3, days: 5, meal_timing: 'after' as const }

describe('buildDosageText', () => {
  it('lao', () =>
    expect(buildDosageText(item, 'ເມັດ', 'lo')).toBe('ກິນເທື່ອລະ 1 ເມັດ, ວັນລະ 3 ເທື່ອ, ຫຼັງອາຫານ, 5 ມື້'))
  it('english', () =>
    expect(buildDosageText(item, 'tablet', 'en')).toBe('Take 1 tablet, 3 times a day, after meals, for 5 days'))
  it('half dose and no meal timing', () =>
    expect(buildDosageText({ ...item, dose_qty: 0.5, meal_timing: 'none' }, 'ເມັດ', 'lo')).toBe(
      'ກິນເທື່ອລະ ½ ເມັດ, ວັນລະ 3 ເທື່ອ, 5 ມື້',
    ))
})
