/** total_qty = ceil(dose_qty × times_per_day × days), tolerant of float noise */
export function calcTotalQty(dose_qty: number, times_per_day: number, days: number): number {
  const raw = dose_qty * times_per_day * days
  return Math.ceil(Math.round(raw * 1e6) / 1e6)
}
