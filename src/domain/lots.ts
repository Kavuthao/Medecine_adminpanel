import dayjs from 'dayjs'

export type LotStatus = 'ok' | 'near' | 'expired'

export function lotStatus(expiry_date: string, today: string, alertDays: number): LotStatus {
  if (expiry_date < today) return 'expired'
  const days = dayjs(expiry_date).diff(dayjs(today), 'day')
  return days <= alertDays ? 'near' : 'ok'
}

export function daysUntil(expiry_date: string, today: string): number {
  return dayjs(expiry_date).diff(dayjs(today), 'day')
}
