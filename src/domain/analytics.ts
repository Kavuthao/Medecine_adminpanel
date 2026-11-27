import dayjs from 'dayjs'
import type { Drug, DrugLot, Prescription, PrescriptionItem, StockMovement } from '@/schemas'

const month = (iso: string) => iso.slice(0, 7)
const byMonth = <T extends { month: string }>(m: Map<string, T>) =>
  [...m.values()].sort((a, b) => a.month.localeCompare(b.month))

function dispensedItems(items: PrescriptionItem[], prescriptions: Prescription[]) {
  const rx = new Map(prescriptions.filter((p) => p.status === 'dispensed').map((p) => [p.id, p]))
  return items.flatMap((i) => {
    const p = rx.get(i.prescription_id)
    return p ? [{ item: i, at: p.dispensed_at ?? p.created_at }] : []
  })
}

export type ProfitRow = { month: string; revenue: number; cost: number; profit: number }

/** Revenue = qty × sell_price at dispense, cost = qty × that lot's cost_price */
export function profitByMonth(
  items: PrescriptionItem[],
  lots: DrugLot[],
  prescriptions: Prescription[],
): ProfitRow[] {
  const lotCost = new Map(lots.map((l) => [l.id, l.cost_price]))
  const m = new Map<string, ProfitRow>()
  for (const { item, at } of dispensedItems(items, prescriptions)) {
    const key = month(at)
    const row = m.get(key) ?? { month: key, revenue: 0, cost: 0, profit: 0 }
    const revenue = item.total_qty * item.sell_price
    const cost = item.total_qty * (item.lot_id ? (lotCost.get(item.lot_id) ?? 0) : 0)
    row.revenue += revenue
    row.cost += cost
    row.profit += revenue - cost
    m.set(key, row)
  }
  return byMonth(m)
}

export type LossRow = { month: string; expired: number; damaged: number }

export function lossByMonth(movements: StockMovement[], lots: DrugLot[]): LossRow[] {
  const lotCost = new Map(lots.map((l) => [l.id, l.cost_price]))
  const m = new Map<string, LossRow>()
  for (const mv of movements) {
    if (mv.type !== 'expired' && mv.type !== 'damaged') continue
    const key = month(mv.created_at)
    const row = m.get(key) ?? { month: key, expired: 0, damaged: 0 }
    row[mv.type] += Math.abs(mv.qty) * (lotCost.get(mv.lot_id) ?? 0)
    m.set(key, row)
  }
  return byMonth(m)
}

export type TopSellerRow = { drug_id: number; qty: number; revenue: number }

export function topSellers(
  items: PrescriptionItem[],
  prescriptions: Prescription[],
  limit: number,
): TopSellerRow[] {
  const m = new Map<number, TopSellerRow>()
  for (const { item } of dispensedItems(items, prescriptions)) {
    const row = m.get(item.drug_id) ?? { drug_id: item.drug_id, qty: 0, revenue: 0 }
    row.qty += item.total_qty
    row.revenue += item.total_qty * item.sell_price
    m.set(item.drug_id, row)
  }
  return [...m.values()].sort((a, b) => b.qty - a.qty).slice(0, limit)
}

export type DeadStockRow = { drug_id: number; onHand: number; lastOut: string | null }

/** Drugs with stock on hand and no `out` movement in the last `days` days */
export function deadStock(
  drugs: Drug[],
  lots: DrugLot[],
  movements: StockMovement[],
  days: number,
  today: string,
): DeadStockRow[] {
  const lotDrug = new Map(lots.map((l) => [l.id, l.drug_id]))
  const lastOut = new Map<number, string>()
  for (const mv of movements) {
    if (mv.type !== 'out') continue
    const d = lotDrug.get(mv.lot_id)
    if (d === undefined) continue
    const prev = lastOut.get(d)
    if (!prev || mv.created_at > prev) lastOut.set(d, mv.created_at)
  }
  const cutoff = dayjs(today).subtract(days, 'day').format('YYYY-MM-DD')
  return drugs.flatMap((d) => {
    const onHand = lots.filter((l) => l.drug_id === d.id).reduce((s, l) => s + l.qty_remaining, 0)
    const last = lastOut.get(d.id) ?? null
    if (onHand <= 0 || (last && last.slice(0, 10) >= cutoff)) return []
    return [{ drug_id: d.id, onHand, lastOut: last }]
  })
}
