import { allocateFefo, InsufficientStockError } from './fefo'
import { lot } from './fixtures'

const today = '2026-11-27'
const lots = [
  lot({ id: 1, expiry_date: '2027-01-31', qty_remaining: 5 }),
  lot({ id: 2, expiry_date: '2026-12-31', qty_remaining: 3 }),
  lot({ id: 3, expiry_date: '2026-10-31', qty_remaining: 50 }),
  lot({ id: 4, expiry_date: '2026-12-01', qty_remaining: 0 }),
]

describe('allocateFefo', () => {
  it('takes earliest-expiring non-expired lots first', () => {
    expect(allocateFefo(lots, 6, today)).toEqual([
      { lot_id: 2, qty: 3 },
      { lot_id: 1, qty: 3 },
    ])
  })
  it('uses a single lot when enough', () => {
    expect(allocateFefo(lots, 2, today)).toEqual([{ lot_id: 2, qty: 2 }])
  })
  it('throws when non-expired stock is insufficient', () => {
    expect(() => allocateFefo(lots, 20, today)).toThrow(InsufficientStockError)
  })
  it('treats a lot expiring today as still usable', () => {
    expect(allocateFefo([lot({ id: 9, expiry_date: today, qty_remaining: 1 })], 1, today)).toEqual([
      { lot_id: 9, qty: 1 },
    ])
  })
})
