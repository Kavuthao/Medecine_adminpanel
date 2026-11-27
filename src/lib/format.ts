import dayjs from 'dayjs'

const kip = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const num = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export function formatKip(n: number): string {
  return `${kip.format(Math.round(n))} ₭`
}

export function formatNumber(n: number): string {
  return num.format(n)
}

export function formatDate(d: string | Date): string {
  return dayjs(d).format('DD/MM/YYYY')
}

export function formatDateTime(d: string | Date): string {
  return dayjs(d).format('DD/MM/YYYY HH:mm')
}
