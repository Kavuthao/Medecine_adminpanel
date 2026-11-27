import type { DrugLot } from '@/schemas'

export class InsufficientStockError extends Error {
  available: number
  requested: number
  constructor(available: number, requested: number) {
    super(`Insufficient stock: ${available} available, ${requested} requested`)
    this.name = 'InsufficientStockError'
    this.available = available
    this.requested = requested
  }
}

export type Allocation = { lot_id: number; qty: number }

/** First-expired-first-out; expired lots (expiry < today) are never used. */
export function allocateFefo(lots: DrugLot[], qty: number, today: string): Allocation[] {
  const usable = lots
    .filter((l) => l.qty_remaining > 0 && l.expiry_date >= today)
    .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date) || a.id - b.id)
  const available = usable.reduce((s, l) => s + l.qty_remaining, 0)
  if (available < qty) throw new InsufficientStockError(available, qty)
  const out: Allocation[] = []
  let left = qty
  for (const l of usable) {
    if (left <= 0) break
    const take = Math.min(left, l.qty_remaining)
    out.push({ lot_id: l.id, qty: take })
    left -= take
  }
  return out
}
