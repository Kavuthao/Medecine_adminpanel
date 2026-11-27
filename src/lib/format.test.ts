import { formatDate, formatKip } from './format'

describe('format', () => {
  it('formats kip with thousands separators and no decimals', () => {
    expect(formatKip(12500)).toBe('12,500 ₭')
    expect(formatKip(0)).toBe('0 ₭')
    expect(formatKip(1234.6)).toBe('1,235 ₭')
  })
  it('formats dates as DD/MM/YYYY', () => {
    expect(formatDate('2026-03-05')).toBe('05/03/2026')
  })
})
