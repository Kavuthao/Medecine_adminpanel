import type { Drug, Prescription, PrescriptionItem, StockMovement } from '@/schemas'
import { deadStock, lossByMonth, profitByMonth, topSellers } from './analytics'
import { lot } from './fixtures'

const rx = (id: number, at: string): Prescription => ({
  id,
  prescription_no: `RX-${id}`,
  patient_id: 1,
  doctor_id: 2,
  status: 'dispensed',
  created_at: at,
  dispensed_by: 3,
  dispensed_at: at,
})
const item = (o: Partial<PrescriptionItem> & Pick<PrescriptionItem, 'id'>): PrescriptionItem => ({
  prescription_id: 1,
  drug_id: 1,
  dose_qty: 1,
  times_per_day: 1,
  days: 10,
  meal_timing: 'after',
  total_qty: 10,
  note: '',
  lot_id: 1,
  sell_price: 2000,
  is_scanned: true,
  ...o,
})
const mv = (o: Partial<StockMovement> & Pick<StockMovement, 'id'>): StockMovement => ({
  lot_id: 1,
  type: 'out',
  qty: -1,
  ref_id: null,
  reason: '',
  created_by: 1,
  created_at: '2026-10-05T10:00:00',
  ...o,
})
const drug = (id: number): Drug => ({
  id,
  category_id: 1,
  unit_id: 1,
  barcode: `B${id}`,
  name: `D${id}`,
  generic_name: '',
  strength: '',
  sell_price: 2000,
  min_stock: 0,
  is_active: true,
})

describe('analytics', () => {
  it('profit uses the cost of the dispensed lot', () => {
    const res = profitByMonth([item({ id: 1 })], [lot({ id: 1, cost_price: 1200 })], [rx(1, '2026-10-05T09:00:00')])
    expect(res).toEqual([{ month: '2026-10', revenue: 20000, cost: 12000, profit: 8000 }])
  })
  it('ignores items of non-dispensed prescriptions', () => {
    const p = { ...rx(1, '2026-10-05T09:00:00'), status: 'pending' as const }
    expect(profitByMonth([item({ id: 1 })], [lot({ id: 1 })], [p])).toEqual([])
  })
  it('loss values expired and damaged qty at lot cost', () => {
    const res = lossByMonth(
      [mv({ id: 1, type: 'expired', qty: -5 }), mv({ id: 2, type: 'damaged', qty: -2 }), mv({ id: 3, type: 'out', qty: -9 })],
      [lot({ id: 1, cost_price: 1000 })],
    )
    expect(res).toEqual([{ month: '2026-10', expired: 5000, damaged: 2000 }])
  })
  it('ranks top sellers by qty', () => {
    const res = topSellers(
      [item({ id: 1, drug_id: 1, total_qty: 5 }), item({ id: 2, drug_id: 2, total_qty: 9 })],
      [rx(1, '2026-10-05T09:00:00')],
      10,
    )
    expect(res.map((r) => r.drug_id)).toEqual([2, 1])
    expect(res[0]).toEqual({ drug_id: 2, qty: 9, revenue: 18000 })
  })
  it('dead stock = on hand but no out movement in N days', () => {
    const lots = [lot({ id: 1, drug_id: 1, qty_remaining: 4 }), lot({ id: 2, drug_id: 2, qty_remaining: 3 })]
    const moves = [mv({ id: 1, lot_id: 2, created_at: '2026-11-20T10:00:00' }), mv({ id: 2, lot_id: 1, created_at: '2026-08-01T10:00:00' })]
    expect(deadStock([drug(1), drug(2)], lots, moves, 60, '2026-11-27')).toEqual([
      { drug_id: 1, onHand: 4, lastOut: '2026-08-01T10:00:00' },
    ])
  })
})
